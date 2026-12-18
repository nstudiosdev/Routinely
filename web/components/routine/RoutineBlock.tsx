// A draggable, edge-resizable routine block.
//
// Pointer events (15-minute snap + column clamp via `lib/slots.ts`); the move
// previews live while dragging and persists once on pointer-up, and the
// top/bottom handles preview a resize the same way. Persistence itself lives
// in the grid controller (optimistic PATCH + reconcile/rollback).

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RoutineBlock as RoutineBlockModel } from "../../lib/api-routine.ts";
import {
  applyDrag,
  clampResize,
  DAY_END,
  DAY_START,
  formatDuration,
  snap15,
  type DayWindow,
  type ResizeEdge,
  type Span,
} from "../../lib/slots.ts";
import type { GridMetrics } from "./WeekGrid.tsx";

export interface BlockCallbacks {
  onMove: (blockId: string, day: number, startMinutes: number) => void;
  onResize: (blockId: string, edge: ResizeEdge, proposedMinutes: number) => void;
  /** A click without a drag opens the block detail dialog. */
  onSelect?: (blockId: string) => void;
}

export interface RoutineBlockProps extends BlockCallbacks {
  block: RoutineBlockModel;
  /** The task this block schedules — drives the label and obligation/hobby style. */
  task?: { title: string; type: "obligation" | "hobby" } | null;
  displayIndex: number;
  occupants: Span[];
  /** The preset's schedulable window; drags and resizes clamp to it. */
  windowStart?: number;
  windowEnd?: number;
  /** Map a template weekday to its column in the rolling window. */
  columnForDay: (weekday: number) => number;
  /** Done (all milestones ticked) or overdue (past end, still open). */
  status?: "done" | "overdue" | null;
  draft: boolean;
  metrics: GridMetrics;
  columnDay: (displayIndex: number) => number;
  /** Past weeks are view-only: no drag, resize or detail dialog. */
  readOnly?: boolean;
}

function formatMinutes(minutes: number): string {
  const clamped = Math.min(Math.max(Math.round(minutes), 0), 24 * 60);
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

/** 15:00 → "3:00 PM" (midnight at 24:00 reads 12:00 AM). */
function formatClockLabel(minutes: number): string {
  const clamped = Math.min(Math.max(Math.round(minutes), 0), 24 * 60);
  const hour24 = Math.floor(clamped / 60) % 24;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  return `${hour12}:${String(clamped % 60).padStart(2, "0")} ${suffix}`;
}

/** 15:00–16:30 → "3:00–4:30 PM". */
function clockRangeLabel(start: number, end: number): string {
  const startLabel = formatClockLabel(start);
  const endLabel = formatClockLabel(end);
  if (startLabel.slice(-2) === endLabel.slice(-2)) {
    return `${startLabel.slice(0, -3)}–${endLabel}`;
  }
  return `${startLabel}–${endLabel}`;
}

/** Grid placement: full 24-hour canvas, 36px rows (15 min = 9px). */
export function blockPlacement(
  displayIndex: number,
  start: number,
  end: number,
): { gridColumn: number; gridRow: string; marginTop: number; height: number } {
  const ROW = 36;
  const startHour = start / 60;
  const durationHours = Math.max(end - start, 15) / 60;
  const row = Math.floor(startHour) + 2;
  const span = Math.max(Math.ceil(startHour + durationHours) - Math.floor(startHour), 1);
  return {
    gridColumn: displayIndex + 2,
    gridRow: `${row} / span ${span}`,
    marginTop: Math.round((startHour - Math.floor(startHour)) * ROW) + 3,
    height: Math.max(Math.round(durationHours * ROW) - 6, 14),
  };
}

const KIND_CLASS: Record<RoutineBlockModel["kind"], string> = {
  fixed: "obligation",
  flexible: "hobby",
};

export default function RoutineBlock({
  block,
  task,
  displayIndex,
  occupants,
  windowStart = DAY_START,
  windowEnd = DAY_END,
  columnForDay,
  status = null,
  draft,
  metrics,
  columnDay,
  readOnly = false,
  onMove,
  onResize,
  onSelect,
}: RoutineBlockProps): React.ReactElement {
  const [preview, setPreview] = useState<{ day: number; start: number; end: number } | null>(null);
  const [mode, setMode] = useState<"idle" | "drag" | "resize">("idle");
  const [dragTarget, setDragTarget] = useState<{ day: number; start: number } | null>(null);
  const dayWindow: DayWindow = { start: windowStart, end: windowEnd };
  const gesture = useRef<{
    mode: "drag" | "resize";
    edge: ResizeEdge;
    origin: { day: number; start: number; end: number };
    displayIndex: number;
    clientX: number;
    clientY: number;
    /** Canvas scroll at pointer-down, so auto-scroll keeps the block under the pointer. */
    scrollLeft: number;
    scrollTop: number;
    /** Pointer offset inside the block, so it tracks the grab point 1:1. */
    grabOffsetY: number;
    moved: boolean;
  } | null>(null);
  const pointerPos = useRef<{ x: number; y: number } | null>(null);
  const autoScrollFrame = useRef<number | null>(null);

  const shown = preview ?? { day: block.day, start: block.start, end: block.end };
  const shownIndex = columnForDay(shown.day);
  const placement = blockPlacement(shownIndex, shown.start, shown.end);
  const duration = Math.max(block.end - block.start, 15);

  // FLIP: when the block's grid placement changes (a column hop during a drag,
  // a dialog edit, a server-side reflow), animate from the old position to the
  // new one instead of snapping. `offsetLeft/Top` are layout coordinates, so a
  // running transform cannot contaminate the next measurement.
  const elementRef = useRef<HTMLDivElement | null>(null);
  const lastPlacement = useRef<{ day: number; start: number; end: number } | null>(null);
  const lastPos = useRef<{ left: number; top: number } | null>(null);
  const flipTimer = useRef<number | null>(null);
  const clearTimer = useRef<number | null>(null);
  /** Visual rect at pointer-up, before the block snaps into its grid slot. */
  const dropRect = useRef<DOMRect | null>(null);
  const dropTimer = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = elementRef.current;
    if (el === null) return;
    const pos = { left: el.offsetLeft, top: el.offsetTop };
    const prev = lastPlacement.current;
    const prevPos = lastPos.current;
    lastPlacement.current = { ...shown };
    lastPos.current = pos;

    // Drop: the block is still painted at the pointer (inline drag transform).
    // Clear it, measure the committed slot, then glide from the pointer
    // position into place. This is the magnetic snap the drag needs.
    const pending = dropRect.current;
    if (pending !== null) {
      dropRect.current = null;
      if (dropTimer.current !== null) {
        window.clearTimeout(dropTimer.current);
        dropTimer.current = null;
      }
      if (flipTimer.current !== null) {
        window.clearTimeout(flipTimer.current);
        flipTimer.current = null;
      }
      el.style.transform = "";
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const to = el.getBoundingClientRect();
        const dx = pending.left - to.left;
        const dy = pending.top - to.top;
        if (Math.abs(dx) >= 1 || Math.abs(dy) >= 1) {
          el.style.transition = "none";
          el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
          void el.offsetWidth;
          el.style.transition = "transform 280ms cubic-bezier(.22,.61,.36,1)";
          requestAnimationFrame(() => {
            el.style.transform = "";
          });
          flipTimer.current = window.setTimeout(() => {
            el.style.transition = "";
            el.style.willChange = "";
            flipTimer.current = null;
          }, 320);
        }
      }
      return;
    }

    if (prev === null || prevPos === null) return;
    const dayChanged = prev.day !== shown.day;
    const timeChanged = prev.start !== shown.start || prev.end !== shown.end;
    if (!dayChanged && !timeChanged) return;
    // A non-drag placement change (dialog edit, server reflow) eases into its
    // new slot; a live drag is handled by the inline transform instead.
    if (gesture.current !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const dx = prevPos.left - pos.left;
    const dy = prevPos.top - pos.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    if (flipTimer.current !== null) {
      window.clearTimeout(flipTimer.current);
      flipTimer.current = null;
    }
    el.style.transition = "none";
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    void el.offsetWidth;
    const ms = 220;
    el.style.transition = `transform ${ms}ms cubic-bezier(.22,.61,.36,1)`;
    el.style.transform = "";
    flipTimer.current = window.setTimeout(() => {
      el.style.transition = "";
      flipTimer.current = null;
    }, ms + 40);
  }, [shown.day, shown.start, shown.end]);

  // Keep the drag/resize preview until the persisted block catches up, so the
  // drop does not flash back to the pre-drag slot for a frame.
  useEffect(() => {
    if (
      preview !== null &&
      block.day === preview.day &&
      block.start === preview.start &&
      block.end === preview.end
    ) {
      setPreview(null);
    }
  }, [block.day, block.start, block.end, preview]);

  useEffect(
    () => () => {
      if (flipTimer.current !== null) window.clearTimeout(flipTimer.current);
      if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
      if (dropTimer.current !== null) window.clearTimeout(dropTimer.current);
      if (autoScrollFrame.current !== null) {
        window.cancelAnimationFrame(autoScrollFrame.current);
        autoScrollFrame.current = null;
      }
    },
    [],
  );

  /** Ease an inline drag transform back to the committed grid position. */
  function settleDrag(ms = 240): void {
    const el = elementRef.current;
    if (el === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.transition = "";
      el.style.transform = "";
      return;
    }
    el.style.transition = `transform ${ms}ms cubic-bezier(.22,.61,.36,1)`;
    el.style.transform = "";
    if (flipTimer.current !== null) window.clearTimeout(flipTimer.current);
    flipTimer.current = window.setTimeout(() => {
      el.style.transition = "";
      el.style.willChange = "";
      flipTimer.current = null;
    }, ms + 40);
  }

  function schedulePreviewClear(): void {
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      setPreview(null);
      clearTimer.current = null;
    }, 600);
  }

  function stopAutoScroll(): void {
    if (autoScrollFrame.current !== null) {
      window.cancelAnimationFrame(autoScrollFrame.current);
      autoScrollFrame.current = null;
    }
    pointerPos.current = null;
  }

  /** Recompute drag transform / drop target / resize preview at a pointer position. */
  function updateGestureAt(clientX: number, clientY: number): void {
    const current = gesture.current;
    if (!current) return;
    if (current.mode === "drag") {
      const el = elementRef.current;
      const scroller = el?.closest(".grid-scroll") as HTMLElement | null;
      const scrolledX = (scroller?.scrollLeft ?? 0) - current.scrollLeft;
      const scrolledY = (scroller?.scrollTop ?? 0) - current.scrollTop;
      if (el !== null) {
        el.style.transition = "none";
        el.style.transform = `translate3d(${
          clientX - current.clientX + scrolledX
        }px, ${clientY - current.clientY + scrolledY}px, 0)`;
      }
      const targetDay = columnDay(metrics.columnIndexAt(clientX));
      const start = snap15(metrics.toMinutes(clientY - current.grabOffsetY));
      const { day, start: clamped } = applyDrag(
        { day: current.origin.day, start: current.origin.start, duration },
        start - current.origin.start,
        targetDay - current.origin.day,
        dayWindow,
      );
      setDragTarget((previous) =>
        previous !== null && previous.day === day && previous.start === clamped
          ? previous
          : { day, start: clamped },
      );
    } else {
      const proposed = snap15(metrics.toMinutes(clientY));
      const clamped = clampResize(
        current.edge,
        proposed,
        occupants,
        { start: current.origin.start, end: current.origin.end },
        dayWindow,
      );
      setPreview(
        current.edge === "start"
          ? { day: current.origin.day, start: clamped, end: current.origin.end }
          : { day: current.origin.day, start: current.origin.start, end: clamped },
      );
    }
  }

  /** Edge auto-scroll while dragging or resizing near the canvas viewport edges. */
  function autoScrollTick(): void {
    const current = gesture.current;
    const pointer = pointerPos.current;
    const scroller = elementRef.current?.closest(".grid-scroll") as HTMLElement | null;
    if (
      current === null ||
      pointer === null ||
      scroller === null ||
      current.moved === false
    ) {
      autoScrollFrame.current =
        current === null || pointer === null || scroller === null
          ? null
          : window.requestAnimationFrame(autoScrollTick);
      return;
    }
    const rect = scroller.getBoundingClientRect();
    const HEADER = 64;
    const TOP_ZONE = rect.top + HEADER + 26;
    const BOTTOM_ZONE = rect.bottom - 44;
    const LEFT_ZONE = rect.left + 44;
    const RIGHT_ZONE = rect.right - 44;
    const MAX_STEP = 16;
    let dy = 0;
    let dx = 0;
    if (pointer.y < TOP_ZONE) {
      dy = -Math.ceil(Math.min(MAX_STEP, ((TOP_ZONE - pointer.y) / 56) * MAX_STEP));
    } else if (pointer.y > BOTTOM_ZONE) {
      dy = Math.ceil(Math.min(MAX_STEP, ((pointer.y - BOTTOM_ZONE) / 56) * MAX_STEP));
    }
    if (pointer.x < LEFT_ZONE) {
      dx = -Math.ceil(Math.min(MAX_STEP, ((LEFT_ZONE - pointer.x) / 56) * MAX_STEP));
    } else if (pointer.x > RIGHT_ZONE) {
      dx = Math.ceil(Math.min(MAX_STEP, ((pointer.x - RIGHT_ZONE) / 56) * MAX_STEP));
    }
    let scrolled = false;
    if (dy !== 0) {
      const before = scroller.scrollTop;
      scroller.scrollTop = before + dy;
      if (scroller.scrollTop !== before) scrolled = true;
    }
    if (dx !== 0) {
      const before = scroller.scrollLeft;
      scroller.scrollLeft = before + dx;
      if (scroller.scrollLeft !== before) scrolled = true;
    }
    if (scrolled && gesture.current === current) {
      updateGestureAt(pointer.x, pointer.y);
    }
    autoScrollFrame.current = window.requestAnimationFrame(autoScrollTick);
  }

  function beginGesture(
    event: React.PointerEvent<HTMLElement>,
    nextMode: "drag" | "resize",
    edge: ResizeEdge,
  ): void {
    if (readOnly) return;
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    const el = elementRef.current;
    const scroller = el?.closest(".grid-scroll") as HTMLElement | null;
    if (nextMode === "drag" && el !== null) {
      el.style.transition = "none";
      el.style.transform = "";
      el.style.willChange = "transform";
    }
    const rect = el?.getBoundingClientRect() ?? null;
    gesture.current = {
      mode: nextMode,
      edge,
      origin: { day: block.day, start: block.start, end: block.end },
      displayIndex,
      clientX: event.clientX,
      clientY: event.clientY,
      scrollLeft: scroller?.scrollLeft ?? 0,
      scrollTop: scroller?.scrollTop ?? 0,
      grabOffsetY: rect === null ? 0 : event.clientY - rect.top,
      moved: false,
    };
    pointerPos.current = { x: event.clientX, y: event.clientY };
    if (autoScrollFrame.current === null) {
      autoScrollFrame.current = window.requestAnimationFrame(autoScrollTick);
    }
    setMode(nextMode);
    event.preventDefault();
    event.stopPropagation();
  }

  function onPointerMove(event: React.PointerEvent<HTMLElement>): void {
    const current = gesture.current;
    if (!current) return;
    if (
      Math.abs(event.clientX - current.clientX) > 3 ||
      Math.abs(event.clientY - current.clientY) > 3
    ) {
      current.moved = true;
    }
    pointerPos.current = { x: event.clientX, y: event.clientY };
    updateGestureAt(event.clientX, event.clientY);
    event.preventDefault();
  }

  function onPointerUp(event: React.PointerEvent<HTMLElement>): void {
    stopAutoScroll();
    const current = gesture.current;
    gesture.current = null;
    setMode("idle");
    setDragTarget(null);
    if (!current) return;
    if (current.mode === "drag" && !current.moved) {
      // A click, not a drag: open the detail dialog instead of persisting a
      // no-op move.
      const el = elementRef.current;
      if (el !== null) {
        el.style.transition = "";
        el.style.transform = "";
        el.style.willChange = "";
      }
      setPreview(null);
      onSelect?.(block.id);
      return;
    }
    if (current.mode === "drag") {
      const targetDay = columnDay(metrics.columnIndexAt(event.clientX));
      const start = snap15(
        metrics.toMinutes(event.clientY - current.grabOffsetY),
      );
      const { day, start: clamped } = applyDrag(
        { day: current.origin.day, start: current.origin.start, duration },
        start - current.origin.start,
        targetDay - current.origin.day,
        dayWindow,
      );
      if (day === block.day && clamped === block.start) {
        // Dropped back on its own slot: glide home, no write.
        settleDrag(240);
        return;
      }
      const el = elementRef.current;
      if (el !== null) {
        dropRect.current = el.getBoundingClientRect();
        if (dropTimer.current !== null) window.clearTimeout(dropTimer.current);
        // Safety net for an ignored drop (e.g. a past day): if the parent
        // never re-places the block, ease it back instead of leaving it off-slot.
        dropTimer.current = window.setTimeout(() => {
          if (dropRect.current !== null) {
            dropRect.current = null;
            settleDrag(200);
          }
          dropTimer.current = null;
        }, 350);
      }
      onMove(block.id, day, clamped);
    } else {
      const proposed = snap15(metrics.toMinutes(event.clientY));
      const clamped = clampResize(
        current.edge,
        proposed,
        occupants,
        { start: current.origin.start, end: current.origin.end },
        dayWindow,
      );
      setPreview(
        current.edge === "start"
          ? { day: current.origin.day, start: clamped, end: current.origin.end }
          : { day: current.origin.day, start: current.origin.start, end: clamped },
      );
      onResize(block.id, current.edge, proposed);
      schedulePreviewClear();
    }
  }

  const taskClass = task !== null && task !== undefined
    ? task.type === "obligation"
      ? "obligation"
      : "hobby"
    : KIND_CLASS[block.kind];
  const label = task?.title ?? (block.kind === "fixed" ? "Fixed block" : "Block");
  const shownDuration = Math.max(shown.end - shown.start, 15);
  const durationLabel = formatDuration(shownDuration);
  const sizeClass = shownDuration >= 90 ? " tall" : shownDuration <= 30 ? " short" : "";
  const rangeLabel = clockRangeLabel(shown.start, shown.end);
  const statusClass =
    status === "done" ? " done" : status === "overdue" ? " overdue" : "";
  const className = `block ${taskClass}${sizeClass}${draft ? " draft" : ""}${
    mode === "drag" ? " dragging" : ""
  }${mode === "resize" ? " resizing" : ""}${readOnly ? " readonly" : ""}${statusClass}`;

  const ghostPlacement =
    dragTarget === null
      ? null
      : blockPlacement(
          columnForDay(dragTarget.day),
          dragTarget.start,
          dragTarget.start + duration,
        );

  return (
    <>
      {ghostPlacement !== null ? (
        <div
          aria-hidden="true"
          className="block-ghost"
          style={{
            gridColumn: ghostPlacement.gridColumn,
            gridRow: ghostPlacement.gridRow,
            marginTop: ghostPlacement.marginTop,
            height: ghostPlacement.height,
          }}
        />
      ) : null}
      <div
        ref={elementRef}
        className={className}
        role="button"
        tabIndex={readOnly ? -1 : 0}
        aria-disabled={readOnly || undefined}
        aria-label={`${label} block ${formatMinutes(shown.start)} to ${formatMinutes(shown.end)}, ${durationLabel}${
          status === "done" ? ", done" : status === "overdue" ? ", overdue" : ""
        }${readOnly ? ", read-only" : ""}`}
        title={label}
        data-block-id={block.id}
        data-day={shown.day}
        data-start={shown.start}
        style={{
          gridColumn: placement.gridColumn,
          gridRow: placement.gridRow,
          marginTop: placement.marginTop,
          height: placement.height,
        }}
      onPointerDown={(event) => beginGesture(event, "drag", "start")}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        stopAutoScroll();
        gesture.current = null;
        setPreview(null);
        setDragTarget(null);
        setMode("idle");
        settleDrag(180);
        if (dropTimer.current !== null) {
          window.clearTimeout(dropTimer.current);
          dropTimer.current = null;
        }
        dropRect.current = null;
      }}
      onKeyDown={(event) => {
        if (readOnly) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect?.(block.id);
        }
      }}
    >
      {readOnly ? null : (
        <div
          aria-hidden
          data-resize="start"
          title="Drag to resize start"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            cursor: "ns-resize",
            zIndex: 3,
          }}
          onPointerDown={(event) => beginGesture(event, "resize", "start")}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        />
      )}
      <div className="n">
        {status === "done" ? (
          <svg className="block-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12.5l4.2 4.2L19 7" />
          </svg>
        ) : status === "overdue" ? (
          <svg className="block-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5V12M12 15.5v.5" />
          </svg>
        ) : null}
        <span className="n-text">{label}</span>
      </div>
      <span className="t" title={rangeLabel}>
        {rangeLabel}
      </span>
      {readOnly ? null : (
        <div
          aria-hidden
          data-resize="end"
          title="Drag to resize end"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 8,
            cursor: "ns-resize",
            zIndex: 3,
          }}
          onPointerDown={(event) => beginGesture(event, "resize", "end")}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        />
      )}
      </div>
    </>
  );
}
