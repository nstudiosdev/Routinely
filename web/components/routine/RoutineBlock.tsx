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
}

function formatMinutes(minutes: number): string {
  const clamped = Math.min(Math.max(Math.round(minutes), 0), 24 * 60);
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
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
  onMove,
  onResize,
  onSelect,
}: RoutineBlockProps): React.ReactElement {
  const [preview, setPreview] = useState<{ day: number; start: number; end: number } | null>(null);
  const [mode, setMode] = useState<"idle" | "drag" | "resize">("idle");
  const dayWindow: DayWindow = { start: windowStart, end: windowEnd };
  const gesture = useRef<{
    mode: "drag" | "resize";
    edge: ResizeEdge;
    origin: { day: number; start: number; end: number };
    displayIndex: number;
    clientX: number;
    clientY: number;
    moved: boolean;
  } | null>(null);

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

  useLayoutEffect(() => {
    const el = elementRef.current;
    if (el === null) return;
    const pos = { left: el.offsetLeft, top: el.offsetTop };
    const prev = lastPlacement.current;
    const prevPos = lastPos.current;
    lastPlacement.current = { ...shown };
    lastPos.current = pos;
    if (prev === null || prevPos === null) return;
    const dayChanged = prev.day !== shown.day;
    const timeChanged = prev.start !== shown.start || prev.end !== shown.end;
    if (!dayChanged && !timeChanged) return;
    // While dragging, vertical moves must track the pointer with no lag; only
    // a horizontal column hop animates.
    if (gesture.current !== null && !dayChanged) return;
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
    // A live drag should keep up with the pointer; committed edits can breathe.
    const ms = gesture.current !== null ? 150 : 220;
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
    },
    [],
  );

  function schedulePreviewClear(): void {
    if (clearTimer.current !== null) window.clearTimeout(clearTimer.current);
    clearTimer.current = window.setTimeout(() => {
      setPreview(null);
      clearTimer.current = null;
    }, 600);
  }

  function beginGesture(
    event: React.PointerEvent<HTMLElement>,
    nextMode: "drag" | "resize",
    edge: ResizeEdge,
  ): void {
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    gesture.current = {
      mode: nextMode,
      edge,
      origin: { day: block.day, start: block.start, end: block.end },
      displayIndex,
      clientX: event.clientX,
      clientY: event.clientY,
      moved: false,
    };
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
    if (current.mode === "drag") {
      const targetDay = columnDay(metrics.columnIndexAt(event.clientX));
      const start = snap15(metrics.toMinutes(event.clientY) - duration / 2);
      const { day, start: clamped } = applyDrag(
        { day: current.origin.day, start: current.origin.start, duration },
        start - current.origin.start,
        targetDay - current.origin.day,
        dayWindow,
      );
      setPreview({ day, start: clamped, end: clamped + duration });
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
    }
    event.preventDefault();
  }

  function onPointerUp(event: React.PointerEvent<HTMLElement>): void {
    const current = gesture.current;
    gesture.current = null;
    setMode("idle");
    if (!current) return;
    if (current.mode === "drag" && !current.moved) {
      // A click, not a drag: open the detail dialog instead of persisting a
      // no-op move.
      setPreview(null);
      onSelect?.(block.id);
      return;
    }
    if (current.mode === "drag") {
      const targetDay = columnDay(metrics.columnIndexAt(event.clientX));
      const start = snap15(metrics.toMinutes(event.clientY) - duration / 2);
      const { day, start: clamped } = applyDrag(
        { day: current.origin.day, start: current.origin.start, duration },
        start - current.origin.start,
        targetDay - current.origin.day,
        dayWindow,
      );
      setPreview({ day, start: clamped, end: clamped + duration });
      onMove(block.id, day, clamped);
      schedulePreviewClear();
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
  const statusClass =
    status === "done" ? " done" : status === "overdue" ? " overdue" : "";
  const className = `block ${taskClass}${sizeClass}${draft ? " draft" : ""}${
    mode === "drag" ? " dragging" : ""
  }${mode === "resize" ? " resizing" : ""}${statusClass}`;

  return (
    <div
      ref={elementRef}
      className={className}
      role="button"
      tabIndex={0}
      aria-label={`${label} block ${formatMinutes(shown.start)} to ${formatMinutes(shown.end)}${
        status === "done" ? ", done" : status === "overdue" ? ", overdue" : ""
      }`}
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
        gesture.current = null;
        setPreview(null);
        setMode("idle");
      }}
    >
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
      <div className="n">{label}</div>
      <span className="t">
        {durationLabel}
      </span>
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
    </div>
  );
}
