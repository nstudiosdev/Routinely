import type { Env } from "../env";
import { HttpError } from "../middleware/auth";
import { daysOfRecurRule } from "../validate/rules";
import {
  listFixedEvents,
  updateScheduleBlock,
  type FixedEventRecord,
} from "../db/queries";

// Schedule move/resize rules (plan Task 7) ---------------------------------
//
// Deterministic and pure: rows are loaded ONCE per call, quarters are scanned
// in 15-minute steps, and NO model is ever called — Task 8's chat route
// consumes this module as-is, so identical input must yield identical output.

/** Final placement of a moved/resized block. */
export interface Placement {
  /** 0 = Sunday … 6 = Saturday (day_of_week). */
  day: number;
  /** Minutes from midnight; always a multiple of 15. */
  startMinutes: number;
}

const GRID = 15;
// The worker-side grid bounds — the window every block is clamped to. Exported
// (Task 22) so the generation prompt and the post-fixer bound sanitizer derive
// the same 07:00–23:00 window instead of restating the literals.
export const DAY_START = 7 * 60; // 07:00 — blocks never start earlier
export const DAY_END = 23 * 60; // 23:00 — [start, end) must fit entirely below this
const MAX_DAY = 6;

interface Span {
  start: number;
  end: number;
}

interface BlockRow {
  routine_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
}

interface SiblingRow {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

/** 'HH:MM' → minutes since midnight; NaN when unparseable. */
function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (m === null) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Minutes since midnight → zero-padded 'HH:MM'. */
function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Snaps UP to the next quarter hour (10:07 → 10:15; exact quarters pass). */
function snapUp(minutes: number): number {
  return Math.ceil(minutes / GRID) * GRID;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Strict interval overlap — adjacent end/start is free (validator rule). */
function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Effective window of one fixed event on one day: [start − before, start + duration + after]. */
function fixedEventSpan(ev: FixedEventRecord): Span | null {
  const start = toMinutes(ev.startTime);
  if (!Number.isFinite(start) || ev.durationMinutes <= 0) return null;
  return {
    start: Math.max(0, start - Math.max(0, ev.bufferBeforeMinutes)),
    end: Math.min(24 * 60, start + ev.durationMinutes + Math.max(0, ev.bufferAfterMinutes)),
  };
}

interface LoadResult {
  block: BlockRow;
  /** Other blocks of the same routine + buffered fixed events, keyed by weekday. */
  spansByDay: Map<number, Span[]>;
}

/**
 * Loads everything a move/resize needs in exactly three reads — the block,
 * its routine's OTHER blocks (self excluded, so a block never collides with
 * itself), and every fixed event expanded via `daysOfRecurRule`.
 */
async function loadContext(env: Env, blockId: string): Promise<LoadResult> {
  const block = await env.DB.prepare(
    "SELECT routine_id, day_of_week, start_time, end_time FROM schedule_blocks WHERE id = ?",
  )
    .bind(blockId)
    .first<BlockRow>();
  if (block === null) throw new HttpError(404, "schedule block not found");

  const siblings = await env.DB.prepare(
    `SELECT day_of_week, start_time, end_time FROM schedule_blocks
     WHERE routine_id = ? AND id <> ?`,
  )
    .bind(block.routine_id, blockId)
    .all<SiblingRow>();

  const events = await listFixedEvents(env);

  const spansByDay = new Map<number, Span[]>();
  const add = (day: number, span: Span): void => {
    if (day < 0 || day > MAX_DAY) return;
    const list = spansByDay.get(day) ?? [];
    list.push(span);
    spansByDay.set(day, list);
  };
  for (const row of siblings.results) {
    add(row.day_of_week, { start: toMinutes(row.start_time), end: toMinutes(row.end_time) });
  }
  for (const ev of events) {
    const span = fixedEventSpan(ev);
    if (span === null) continue;
    for (const day of daysOfRecurRule(ev.recurRule)) add(day, span);
  }
  return { block, spansByDay };
}

/**
 * First free quarter at/after `from` whose [s, s + duration) fits inside
 * 07:00–23:00; `null` when the day is exhausted (a target past the last
 * fitting slot yields `null` immediately, which is what makes a 23:00 drop
 * with an exceeding span wrap to the next day).
 */
function firstFreeSlot(spans: Span[], from: number, duration: number): number | null {
  const lastStart = DAY_END - duration;
  for (let s = Math.max(from, DAY_START); s <= lastStart; s += GRID) {
    const slot: Span = { start: s, end: s + duration };
    if (!spans.some((sp) => overlaps(slot, sp))) return s;
  }
  return null;
}

/**
 * Moves a block to `day`/`startMinutes` (plan Task 7): snap up to the
 * 15-minute grid, clamp into 07:00–23:00, then scan DOWNWARD (= later times)
 * in 15-minute steps for the first free range. When the target day is
 * exhausted, wrap to the subsequent days in order (day+1 … 6), each scanned
 * from 07:00. If the whole remaining week is full → `422`. Persists via
 * `updateScheduleBlock` and returns the final placement.
 */
export async function moveBlock(
  env: Env,
  blockId: string,
  day: number,
  startMinutes: number,
): Promise<Placement> {
  if (!Number.isInteger(day) || day < 0 || day > MAX_DAY) {
    throw new HttpError(422, "day must be between 0 and 6");
  }
  if (!Number.isFinite(startMinutes)) {
    throw new HttpError(422, "startMinutes must be a number");
  }
  const { block, spansByDay } = await loadContext(env, blockId);
  const duration = Math.max(GRID, toMinutes(block.end_time) - toMinutes(block.start_time));

  // Snap up to the grid, then clamp the target INTO the day window. A target
  // whose span would pass 23:00 simply has no fitting slot at/after it, so
  // `firstFreeSlot` returns null and the scan wraps to the next day.
  const target = clamp(snapUp(startMinutes), DAY_START, DAY_END);

  let placedDay = day;
  let start = firstFreeSlot(spansByDay.get(day) ?? [], target, duration);
  if (start === null) {
    for (let next = day + 1; next <= MAX_DAY && start === null; next++) {
      start = firstFreeSlot(spansByDay.get(next) ?? [], DAY_START, duration);
      if (start !== null) placedDay = next;
    }
  }
  if (start === null) throw new HttpError(422, "no open slot this week");

  const updated = await updateScheduleBlock(env, blockId, {
    day: placedDay,
    start: toHHMM(start),
    end: toHHMM(start + duration),
  });
  if (updated === null) throw new HttpError(404, "schedule block not found");
  return { day: placedDay, startMinutes: start };
}

/**
 * Resizes a block on its CURRENT day (plan Task 7): snap both edges to the
 * 15-minute grid, clamp into 07:00–23:00, enforce `end − start ≥ 15`, then
 * retreat any growing edge (start-left / end-right) to the first free quarter
 * before the blocking neighbour or buffered fixed event — the "never
 * overlaps" invariant is absolute. Persists and returns `{day, startMinutes}`
 * (the new duration is implied by the row's updated `end_time`).
 */
export async function resizeBlock(
  env: Env,
  blockId: string,
  startMinutes?: number,
  endMinutes?: number,
): Promise<Placement> {
  if (startMinutes !== undefined && !Number.isFinite(startMinutes)) {
    throw new HttpError(422, "startMinutes must be a number");
  }
  if (endMinutes !== undefined && !Number.isFinite(endMinutes)) {
    throw new HttpError(422, "endMinutes must be a number");
  }
  const { block, spansByDay } = await loadContext(env, blockId);
  const day = block.day_of_week;
  const curStart = toMinutes(block.start_time);
  const curEnd = toMinutes(block.end_time);
  const spans = spansByDay.get(day) ?? [];

  // Snap + clamp into the day window; the start keeps room for the minimum.
  let s = startMinutes !== undefined
    ? clamp(snapUp(startMinutes), DAY_START, DAY_END - GRID)
    : curStart;
  let e = endMinutes !== undefined ? clamp(snapUp(endMinutes), DAY_START, DAY_END) : curEnd;
  if (e < s + GRID) e = s + GRID; // min duration: end − start ≥ 15

  // Growing start-left: retreat to the first free quarter past any blocker.
  if (s < curStart) {
    const regionEnd = Math.min(e, curStart);
    const blockers = spans.filter((sp) => overlaps({ start: s, end: regionEnd }, sp));
    if (blockers.length > 0) {
      const pastBlocker = snapUp(Math.max(...blockers.map((sp) => sp.end)));
      s = Math.min(pastBlocker, curStart);
    }
  }
  // Growing end-right: retreat to the last free quarter before any blocker.
  if (e > curEnd) {
    const regionStart = Math.max(s, curEnd);
    const blockers = spans.filter((sp) => overlaps({ start: regionStart, end: e }, sp));
    if (blockers.length > 0) {
      const beforeBlocker = Math.floor(Math.min(...blockers.map((sp) => sp.start)) / GRID) * GRID;
      e = Math.max(beforeBlocker, curEnd);
    }
  }

  // Invariants: min duration, day window, and — absolutely — no overlap.
  if (e < s + GRID) e = s + GRID;
  if (s < DAY_START || e > DAY_END || e <= s || spans.some((sp) => overlaps({ start: s, end: e }, sp))) {
    throw new HttpError(422, "no open slot this week");
  }

  const updated = await updateScheduleBlock(env, blockId, { start: toHHMM(s), end: toHHMM(e) });
  if (updated === null) throw new HttpError(404, "schedule block not found");
  return { day, startMinutes: s };
}
