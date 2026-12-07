// Week-grid slot math (pure, no React).
//
// Mirrors the server rules in `worker/src/ai/ops.ts` (snap UP to the
// 15-minute grid, clamp into 07:00-23:00, growing edges retreat before
// neighbours) so drag/resize previews agree with what the worker persists.
// The worker remains the source of truth: every edit reconciles with the
// PATCH response row and rolls back on 422/404.

/** 07:00 in minutes from midnight — blocks never start earlier. */
export const DAY_START = 7 * 60;

/** 23:00 in minutes from midnight — [start, end) must fit below this. */
export const DAY_END = 23 * 60;

/** Grid bounds `[start, end)` in minutes from midnight. */
export const DAY_BOUNDS = [DAY_START, DAY_END] as const;

/** 15-minute grid step everywhere (grid, drag, resize, forms). */
export const GRID_MINUTES = 15;

/** 0 = Sunday … 6 = Saturday (`worker/src/validate/rules.ts`). */
export const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Display column order: copies the approved mockup's week-grid header row
 * verbatim (Mon … Sun). Day *numbers* still follow the 0 = Sunday convention
 * — only the presentation order is Monday-first.
 */
export const WEEK_COLUMN_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Snaps UP to the next quarter hour (10:07 → 10:15; exact quarters pass). */
export function snap15(minutes: number): number {
  return Math.ceil(minutes / GRID_MINUTES) * GRID_MINUTES;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Clamps a drop/resize target into the day window while keeping `duration`
 * minutes fitting: `DAY_START ≤ start ≤ DAY_END − duration`.
 */
export function clampToDay(minutes: number, duration: number): number {
  const latest = Math.max(DAY_START, DAY_END - Math.max(duration, GRID_MINUTES));
  return clamp(snap15(minutes), DAY_START, latest);
}

/**
 * Grid occupancy key `col:minutes` (the mockup's `occupied` convention:
 * `col + ':' + m` per 15-minute quarter).
 */
export function slotKey(day: number, minutes: number): string {
  return `${day}:${minutes}`;
}

export interface Span {
  start: number;
  end: number;
}

export type ResizeEdge = "start" | "end";

/**
 * Neighbour-clamp mirror of `resizeBlock` in `worker/src/ai/ops.ts`: snap the
 * proposed edge up to the grid, clamp it into 07:00–23:00 (the start keeps
 * room for the 15-minute minimum), then retreat a growing edge to the first
 * free quarter before/after any blocking occupant.
 *
 * @param edge which edge moves (`"start"` grows left, `"end"` grows right)
 * @param proposed the pointer-derived edge in minutes from midnight
 * @param occupants OTHER spans on the same day (self excluded)
 * @param current the block's current span (the retreat bounds)
 */
export function clampResize(
  edge: ResizeEdge,
  proposed: number,
  occupants: Span[],
  current: Span,
): number {
  const overlaps = (a: Span, b: Span): boolean => a.start < b.end && b.start < a.end;
  if (edge === "start") {
    let s = clamp(snap15(proposed), DAY_START, DAY_END - GRID_MINUTES);
    if (s < current.start) {
      const regionEnd = Math.min(current.end, current.start);
      const blockers = occupants.filter((span) => overlaps({ start: s, end: regionEnd }, span));
      if (blockers.length > 0) {
        s = Math.min(snap15(Math.max(...blockers.map((span) => span.end))), current.start);
      }
    }
    return Math.min(s, current.end - GRID_MINUTES);
  }
  let e = clamp(snap15(proposed), DAY_START, DAY_END);
  if (e > current.end) {
    const blockers = occupants.filter((span) =>
      overlaps({ start: Math.max(current.start, current.end), end: e }, span),
    );
    if (blockers.length > 0) {
      e = Math.max(
        Math.floor(Math.min(...blockers.map((span) => span.start)) / GRID_MINUTES) *
          GRID_MINUTES,
        current.end,
      );
    }
  }
  return Math.max(e, current.start + GRID_MINUTES);
}

/**
 * Pointer-drag math: converts a pointer delta into a snapped, clamped
 * placement. `deltaMinutes` is the raw vertical drift (dy × minutes-per-px),
 * `deltaDays` the rounded horizontal column hop; the day clamps to 0…6 and
 * the start snaps up and clamps into the day window for `duration` minutes.
 */
export function applyDrag(
  origin: { day: number; start: number; duration: number },
  deltaMinutes: number,
  deltaDays: number,
): { day: number; start: number } {
  const day = clamp(Math.round(origin.day + deltaDays), 0, 6);
  return { day, start: clampToDay(origin.start + deltaMinutes, origin.duration) };
}
