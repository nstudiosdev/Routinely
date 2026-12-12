// A draggable, edge-resizable routine block.
//
// Pointer events (15-minute snap + column clamp via `lib/slots.ts`); the move
// previews live while dragging and persists once on pointer-up, and the
// top/bottom handles preview a resize the same way. Persistence itself lives
// in the grid controller (optimistic PATCH + reconcile/rollback).

import { useRef, useState } from "react";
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
  draft,
  metrics,
  columnDay,
  onMove,
  onResize,
  onSelect,
}: RoutineBlockProps): React.ReactElement {
  const [preview, setPreview] = useState<{ day: number; start: number; end: number } | null>(null);
  const [mode, setMode] = useState<"idle" | "drag" | "resize">("idle");
  const window: DayWindow = { start: windowStart, end: windowEnd };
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
  const placement = blockPlacement(displayIndex, shown.start, shown.end);
  const duration = Math.max(block.end - block.start, 15);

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
        window,
      );
      setPreview({ day, start: clamped, end: clamped + duration });
    } else {
      const proposed = snap15(metrics.toMinutes(event.clientY));
      const clamped = clampResize(
        current.edge,
        proposed,
        occupants,
        { start: current.origin.start, end: current.origin.end },
        window,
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
    const finalPreview = preview;
    // The preview state may lag the last move event by a frame; recompute the
    // commit from this event so the persisted slot matches the pointer.
    if (current.mode === "drag") {
      const targetDay = columnDay(metrics.columnIndexAt(event.clientX));
      const start = snap15(metrics.toMinutes(event.clientY) - duration / 2);
      const { day, start: clamped } = applyDrag(
        { day: current.origin.day, start: current.origin.start, duration },
        start - current.origin.start,
        targetDay - current.origin.day,
        window,
      );
      setPreview(null);
      onMove(block.id, day, clamped);
    } else {
      const proposed = snap15(metrics.toMinutes(event.clientY));
      void finalPreview;
      setPreview(null);
      onResize(block.id, current.edge, proposed);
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
  const className = `block ${taskClass}${sizeClass}${draft ? " draft" : ""}${
    mode === "drag" ? " dragging" : ""
  }${mode === "resize" ? " resizing" : ""}`;

  return (
    <div
      className={className}
      role="button"
      tabIndex={0}
      aria-label={`${label} block ${formatMinutes(shown.start)} to ${formatMinutes(shown.end)}`}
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
