import type { Env } from "../env";
import { HttpError } from "../middleware/auth";
import { daysOfRecurRule } from "../validate/rules";
import {
  listFixedEvents,
  listScheduleBlocks,
  insertScheduleBlocks,
  updateScheduleBlock,
  type FixedEventRecord,
  type NewScheduleBlock,
  type ScheduleBlockRecord,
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
// The DEFAULT schedulable window when the user stored no available hours.
// The board itself is a full day; Custom opens the whole 24 hours, while the
// fixed presets narrow it to their wake/sleep edges.
export const DAY_START = 7 * 60; // 07:00 — default start
export const DAY_END = 23 * 60; // 23:00 — default end

/** The whole board, used to bound any per-user window. */
export const BOARD_START = 0;
export const BOARD_END = 24 * 60;

/** One user's schedulable window, in minutes from midnight. */
export interface DayWindow {
  start: number;
  end: number;
}

/** The window used when nothing is stored (07:00-23:00). */
export const DEFAULT_WINDOW: DayWindow = { start: DAY_START, end: DAY_END };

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
  week_start: string | null;
}

interface SiblingRow {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

/** 'HH:MM' → minutes since midnight; NaN when unparseable. 24:00 → 1440. */
function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (m === null) return NaN;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours === 24 && minutes === 0) return 24 * 60;
  if (hours > 23 || minutes > 59) return NaN;
  return hours * 60 + minutes;
}

/**
 * The user's schedulable window from stored settings, bounded by the board.
 * A missing or invalid window falls back to the default 07:00-23:00. Custom
 * stores 00:00-24:00, so the whole board is schedulable.
 */
export function windowFromSettings(settings: Record<string, unknown>): DayWindow {
  const read = (key: string): string =>
    typeof settings[key] === "string" ? (settings[key] as string) : "";
  const rawStart = toMinutes(read("availableHoursStart"));
  const rawEnd = toMinutes(read("availableHoursEnd"));
  const start = Number.isFinite(rawStart) ? rawStart : DAY_START;
  const end = Number.isFinite(rawEnd) ? rawEnd : DAY_END;
  return end > start && start >= BOARD_START && end <= BOARD_END
    ? { start, end }
    : { ...DEFAULT_WINDOW };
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
    "SELECT routine_id, day_of_week, start_time, end_time, week_start FROM schedule_blocks WHERE id = ?",
  )
    .bind(blockId)
    .first<BlockRow>();
  if (block === null) throw new HttpError(404, "schedule block not found");

  const siblings = await env.DB.prepare(
    `SELECT day_of_week, start_time, end_time FROM schedule_blocks
     WHERE routine_id = ? AND id <> ? AND week_start IS ?`,
  )
    .bind(block.routine_id, blockId, block.week_start)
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
 * First free quarter at/after `from` whose [s, s + duration) fits inside the
 * window; `null` when the day is exhausted (a target past the last fitting
 * slot yields `null` immediately, which is what makes a 23:00 drop with an
 * exceeding span wrap to the next day).
 */
function firstFreeSlot(
  spans: Span[],
  from: number,
  duration: number,
  window: DayWindow,
): number | null {
  const lastStart = window.end - duration;
  for (let s = Math.max(from, window.start); s <= lastStart; s += GRID) {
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
  window: DayWindow = DEFAULT_WINDOW,
): Promise<Placement> {
  if (!Number.isInteger(day) || day < 0 || day > MAX_DAY) {
    throw new HttpError(422, "day must be between 0 and 6");
  }
  if (!Number.isFinite(startMinutes)) {
    throw new HttpError(422, "startMinutes must be a number");
  }
  const { block, spansByDay } = await loadContext(env, blockId);
  const duration = Math.max(GRID, toMinutes(block.end_time) - toMinutes(block.start_time));

  // Snap up to the grid, then clamp the target INTO the window. A target
  // whose span would pass the window end simply has no fitting slot at/after
  // it, so `firstFreeSlot` returns null and the scan wraps to the next day.
  const target = clamp(snapUp(startMinutes), window.start, window.end);

  let placedDay = day;
  let start = firstFreeSlot(spansByDay.get(day) ?? [], target, duration, window);
  if (start === null) {
    for (let next = day + 1; next <= MAX_DAY && start === null; next++) {
      start = firstFreeSlot(spansByDay.get(next) ?? [], window.start, duration, window);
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
 * Sets a block to an EXACT day/start/end from the detail dialog. Unlike drag
 * and resize, this does not snap to 15 minutes: the dialog accepts any minute
 * value (for example 1 h 2 min). The window, no-overlap, and duration rules
 * still hold, so an invalid edit is a 422 rather than a silent clamp.
 */
export async function setBlock(
  env: Env,
  blockId: string,
  day: number,
  startMinutes: number,
  endMinutes: number,
  window: DayWindow,
): Promise<Placement & { endMinutes: number }> {
  if (!Number.isInteger(day) || day < 0 || day > MAX_DAY) {
    throw new HttpError(422, "day must be between 0 and 6");
  }
  if (!Number.isInteger(startMinutes) || !Number.isInteger(endMinutes)) {
    throw new HttpError(422, "startMinutes and endMinutes must be integers");
  }
  if (endMinutes <= startMinutes) {
    throw new HttpError(422, "end must be after start");
  }
  if (startMinutes < window.start || endMinutes > window.end) {
    throw new HttpError(422, "block is outside the available window");
  }
  const { spansByDay } = await loadContext(env, blockId);
  const span = { start: startMinutes, end: endMinutes };
  if ((spansByDay.get(day) ?? []).some((other) => overlaps(span, other))) {
    throw new HttpError(422, "block overlaps another block or fixed event");
  }
  const updated = await updateScheduleBlock(env, blockId, {
    day,
    start: toHHMM(startMinutes),
    end: toHHMM(endMinutes),
  });
  if (updated === null) throw new HttpError(404, "schedule block not found");
  return { day, startMinutes, endMinutes };
}

/**
 * Creates one manual block (task + date/time entered by the user) in the
 * latest routine. Exact minutes are allowed; the window, fixed events (with
 * buffers) and existing blocks are all checked, so an occupied slot is a 422
 * rather than a silent overlap.
 */
export async function createBlock(
  env: Env,
  routineId: string,
  taskId: string,
  day: number,
  startMinutes: number,
  endMinutes: number,
  window: DayWindow,
  weekStart: string | null = null,
): Promise<ScheduleBlockRecord> {
  if (!Number.isInteger(day) || day < 0 || day > MAX_DAY) {
    throw new HttpError(422, "day must be between 0 and 6");
  }
  if (!Number.isInteger(startMinutes) || !Number.isInteger(endMinutes)) {
    throw new HttpError(422, "startMinutes and endMinutes must be integers");
  }
  if (endMinutes <= startMinutes) {
    throw new HttpError(422, "end must be after start");
  }
  if (startMinutes < window.start || endMinutes > window.end) {
    throw new HttpError(422, "block is outside the available window");
  }
  const span = { start: startMinutes, end: endMinutes };

  for (const event of await listFixedEvents(env)) {
    if (!daysOfRecurRule(event.recurRule).includes(day)) continue;
    const start = toMinutes(event.startTime);
    if (!Number.isFinite(start) || event.durationMinutes <= 0) continue;
    const eventSpan = {
      start: Math.max(0, start - Math.max(0, event.bufferBeforeMinutes)),
      end: Math.min(
        24 * 60,
        start + event.durationMinutes + Math.max(0, event.bufferAfterMinutes),
      ),
    };
    if (overlaps(span, eventSpan)) {
      throw new HttpError(422, "that time is already taken");
    }
  }

  for (const sibling of await listScheduleBlocks(env, routineId, weekStart)) {
    if (sibling.day !== day) continue;
    if (
      overlaps(span, {
        start: toMinutes(sibling.start),
        end: toMinutes(sibling.end),
      })
    ) {
      throw new HttpError(422, "that time is already taken");
    }
  }

  const block: NewScheduleBlock = {
    id: crypto.randomUUID(),
    taskId,
    day,
    start: toHHMM(startMinutes),
    end: toHHMM(endMinutes),
    kind: "flexible",
    weekStart,
  };
  await insertScheduleBlocks(env, routineId, [block]);
  const created = (await listScheduleBlocks(env, routineId, weekStart)).find(
    (row) => row.id === block.id,
  );
  if (created === undefined) throw new Error("createBlock: insert failed");
  return created;
}

/**
 * Resizes a block on its CURRENT day (plan Task 7): snap both edges to the
 * 15-minute grid, clamp into the window, enforce `end − start ≥ 15`, then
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
  window: DayWindow = DEFAULT_WINDOW,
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

  // Snap + clamp into the window; the start keeps room for the minimum.
  let s = startMinutes !== undefined
    ? clamp(snapUp(startMinutes), window.start, window.end - GRID)
    : curStart;
  let e = endMinutes !== undefined ? clamp(snapUp(endMinutes), window.start, window.end) : curEnd;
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

  // Invariants: min duration, window, and — absolutely — no overlap.
  if (e < s + GRID) e = s + GRID;
  if (s < window.start || e > window.end || e <= s || spans.some((sp) => overlaps({ start: s, end: e }, sp))) {
    throw new HttpError(422, "no open slot this week");
  }

  const updated = await updateScheduleBlock(env, blockId, { start: toHHMM(s), end: toHHMM(e) });
  if (updated === null) throw new HttpError(404, "schedule block not found");
  return { day, startMinutes: s };
}
