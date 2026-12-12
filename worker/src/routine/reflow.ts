// Re-flow a routine into the user's current rhythm window.
//
// Changing the rhythm preset (wake, sleep, schedulable hours) must not leave
// the board showing blocks that are now inside sleep or outside the waking
// window. This module re-places every offending block deterministically: no
// model call, no randomisation, same input gives the same week.
//
// Hard constraints only:
//  - every block fits fully inside [availableHoursStart, availableHoursEnd]
//    intersected with the worker grid (07:00-23:00);
//  - no block overlaps a fixed event or its commute buffers;
//  - no two blocks overlap.
//
// Peak-focus optimisation is deliberately NOT attempted here: that is the
// generator's job, and reshuffling a whole week on a settings save would be
// surprising. Blocks already inside the window keep their day and time.

import { DAY_END, DAY_START } from "../ai/ops";
import { daysOfRecurRule } from "../validate/rules";
import {
  listFixedEvents,
  listScheduleBlocks,
  updateScheduleBlock,
  type ScheduleBlockRecord,
} from "../db/queries";
import type { Env } from "../env";

const GRID = 15;
const MIN_DURATION = 15;
const MAX_DAY = 6;

interface Span {
  start: number;
  end: number;
}

export interface ReflowResult {
  applied: boolean;
  moved: number;
  kept: number;
  /** Blocks that could not be placed without dropping work. */
  unplaced: number;
}

/** 'HH:MM' → minutes since midnight; NaN when unparseable. */
function toMinutes(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (match === null) return NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Minutes since midnight → zero-padded 'HH:MM'. */
function toHHMM(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function snapUp(minutes: number): number {
  return Math.ceil(minutes / GRID) * GRID;
}

/** Strict interval overlap: adjacent end/start is free. */
function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * The schedulable window from stored settings, clamped to the worker grid.
 * An unset or inverted window falls back to the full grid.
 */
export function schedulableWindow(settings: Record<string, unknown>): {
  start: number;
  end: number;
} {
  const read = (key: string): string =>
    typeof settings[key] === "string" ? (settings[key] as string) : "";
  const rawStart = toMinutes(read("availableHoursStart"));
  const rawEnd = toMinutes(read("availableHoursEnd"));
  const start = Number.isFinite(rawStart) ? Math.max(DAY_START, rawStart) : DAY_START;
  const end = Number.isFinite(rawEnd) ? Math.min(DAY_END, rawEnd) : DAY_END;
  return end - start >= MIN_DURATION
    ? { start, end }
    : { start: DAY_START, end: DAY_END };
}

function fits(
  day: number,
  start: number,
  duration: number,
  occupied: Span[],
  window: { start: number; end: number },
): boolean {
  if (day < 0 || day > MAX_DAY) return false;
  if (start < window.start || start + duration > window.end) return false;
  const slot = { start, end: start + duration };
  return !occupied.some((span) => overlaps(slot, span));
}

/** First free quarter on one day at/after `from`, or null. */
function scanDay(
  from: number,
  duration: number,
  occupied: Span[],
  window: { start: number; end: number },
): number | null {
  for (let start = snapUp(Math.max(from, window.start)); start + duration <= window.end; start += GRID) {
    const slot = { start, end: start + duration };
    if (!occupied.some((span) => overlaps(slot, span))) return start;
  }
  return null;
}

/**
 * Placement order: the block's own day first (from its current time, then
 * from the window start), then the rest of the week in calendar order.
 */
function place(
  day: number,
  preferredStart: number,
  duration: number,
  occupied: Span[][],
  window: { start: number; end: number },
): { day: number; start: number } | null {
  const later = Array.from({ length: MAX_DAY - day }, (_, index) => day + 1 + index);
  const earlier = Array.from({ length: day }, (_, index) => index);
  for (const candidate of [day, ...later, ...earlier]) {
    const from = candidate === day ? Math.max(preferredStart, window.start) : window.start;
    const start = scanDay(from, duration, occupied[candidate], window);
    if (start !== null) return { day: candidate, start };
    if (candidate === day) {
      // A slot before the preferred time is still better than leaving the
      // block outside the window.
      const earlierSlot = scanDay(window.start, duration, occupied[candidate], window);
      if (earlierSlot !== null) return { day: candidate, start: earlierSlot };
    }
  }
  return null;
}

/**
 * Re-places every block of `routineId` that no longer fits the stored window.
 * Returns counts so the client can tell the user what happened.
 */
export async function reflowRoutine(
  env: Env,
  routineId: string,
  settings: Record<string, unknown>,
): Promise<ReflowResult> {
  const window = schedulableWindow(settings);
  const blocks = await listScheduleBlocks(env, routineId);
  if (blocks.length === 0) {
    return { applied: true, moved: 0, kept: 0, unplaced: 0 };
  }

  const occupied: Span[][] = Array.from({ length: 7 }, () => []);
  const events = await listFixedEvents(env);
  for (const event of events) {
    const start = toMinutes(event.startTime);
    if (!Number.isFinite(start) || event.durationMinutes <= 0) continue;
    const span: Span = {
      start: Math.max(0, start - Math.max(0, event.bufferBeforeMinutes)),
      end: Math.min(
        24 * 60,
        start + event.durationMinutes + Math.max(0, event.bufferAfterMinutes),
      ),
    };
    for (const day of daysOfRecurRule(event.recurRule)) {
      if (day >= 0 && day <= MAX_DAY) occupied[day].push(span);
    }
  }

  const ordered = reflowOrder(blocks);

  let moved = 0;
  let kept = 0;
  let unplaced = 0;

  for (const block of ordered) {
    const currentStart = toMinutes(block.start);
    const duration = Math.max(MIN_DURATION, toMinutes(block.end) - currentStart);

    if (fits(block.day, currentStart, duration, occupied[block.day], window)) {
      occupied[block.day].push({ start: currentStart, end: currentStart + duration });
      kept += 1;
      continue;
    }

    const placed = place(block.day, currentStart, duration, occupied, window);
    if (placed === null) {
      // Dropping work silently is worse than reporting the overflow. Keep the
      // row as-is so the user can see it and regenerate.
      occupied[block.day].push({ start: currentStart, end: currentStart + duration });
      unplaced += 1;
      continue;
    }

    if (placed.day !== block.day || placed.start !== currentStart) {
      await updateScheduleBlock(env, block.id, {
        day: placed.day,
        start: toHHMM(placed.start),
        end: toHHMM(placed.start + duration),
      });
      moved += 1;
    } else {
      kept += 1;
    }
    occupied[placed.day].push({ start: placed.start, end: placed.start + duration });
  }

  return { applied: true, moved, kept, unplaced };
}

/** Blocks of a routine in the order the reflow processes them. */
export function reflowOrder(blocks: ScheduleBlockRecord[]): ScheduleBlockRecord[] {
  return [...blocks].sort((a, b) => {
    const byDay = a.day - b.day;
    return byDay !== 0 ? byDay : toMinutes(a.start) - toMinutes(b.start);
  });
}
