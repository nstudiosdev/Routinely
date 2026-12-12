import type { Task } from "../db/queries";

// Deterministic validation rules (spec §6 "Validator — no LLM").
//
// Pure functions only: no I/O, no clock, no randomness — Task 10's fixer
// re-runs this on every patch, and identical input must yield identical
// violations. Day numbers follow the JS Date convention: 0 = Sunday … 6 =
// Saturday (matches day_of_week in migrations/0001_init.sql).

export type ViolationRule =
  | "overlap"
  | "fixed_collision"
  | "capacity"
  | "deadline"
  | "orphan"
  /**
   * Task 22: an adjustment made by the post-fixer bound sanitizer (a block
   * outside the grid window, clamped or dropped). Emitted by the route, never
   * by `validateRoutine` — the rule engine stays pure/deterministic.
   */
  | "bounds";

/**
 * Day numbering — the ONE source of truth for the 0–6 convention
 * (0 = Sunday … 6 = Saturday, matching `day_of_week` in migrations/0001_init.sql
 * and JS `Date#getUTCDay`). Producers (prompt builders, routes) take their
 * labels/order from here and consumers (validator, Task 11's calendar grid)
 * mirror this array's order — so a UI grid can never invert the week.
 */
export const DAY_OF_WEEK_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const MIN_DAY_OF_WEEK = 0;
export const MAX_DAY_OF_WEEK = DAY_OF_WEEK_LABELS.length - 1; // 6

// Day encoding — DERIVED, never restated (controller ruling: the 0–6
// convention lives only in this file). Reorder DAY_OF_WEEK_LABELS once and
// every consumer below follows: the full day set, the RRULE code→index
// mapping, and the prompt labels all read from that single source.
// (Moved here from routes/routines.ts in Task 12 so routes/context/ops all
// read from the single source of truth instead of importing from a route.)

/** Every valid day number, derived from the shared labels array. */
const ALL_DAYS: number[] = DAY_OF_WEEK_LABELS.map((_, index) => index);

/**
 * RRULE two-letter weekday codes in label order: Sunday → "SU", … "SA".
 * Derived from the label's first two letters, so the code↔index mapping can
 * never drift from DAY_OF_WEEK_LABELS.
 */
export const RRULE_WEEKDAY_CODES: readonly string[] = DAY_OF_WEEK_LABELS.map(
  (label) => label.slice(0, 2).toUpperCase(),
);

const RRULE_WEEKDAYS: Record<string, number> = Object.fromEntries(
  RRULE_WEEKDAY_CODES.map((code, day) => [code, day]),
);

/**
 * Maps `fixed_events.recur_rule` to weekday numbers for `validateRoutine` —
 * RRULE parsing is deliberately out of scope for the rules module, so the
 * caller does it. Bounded and deterministic: only BYDAY is read (no
 * evaluation); a rule without a readable BYDAY is treated as recurring every
 * day, which is the conservative choice for collision checks.
 */
export function daysOfRecurRule(recurRule: string): number[] {
  const match = /BYDAY=([A-Za-z,]+)/i.exec(recurRule);
  if (match === null) return [...ALL_DAYS];
  const days = new Set<number>();
  for (const token of match[1].split(",")) {
    // Strip an optional interval prefix ("2MO", "-1FR") — day granularity only.
    const code = /^(?:-?\d+)?([A-Za-z]{2})$/.exec(token.trim())?.[1]?.toUpperCase();
    const day = code !== undefined ? RRULE_WEEKDAYS[code] : undefined;
    if (day !== undefined) days.add(day);
  }
  return days.size > 0 ? [...days] : [...ALL_DAYS];
}

export interface Violation {
  rule: ViolationRule;
  blockId: string;
  message: string;
}

/** Row shape of schedule_blocks as the validator consumes it. */
export interface ScheduleBlock {
  id: string;
  taskId: string | null;
  /** 0 = Sunday … 6 = Saturday (day_of_week). */
  day: number;
  /** 'HH:MM' */
  start: string;
  /** 'HH:MM' */
  end: string;
  kind: "fixed" | "flexible";
}

/**
 * A recurring fixed event expanded to concrete weekdays. Callers map
 * fixed_events.recur_rule to `days` (0–6) before validating — RRULE parsing
 * is deliberately NOT part of these rules.
 */
export interface FixedEvent {
  id: string;
  title: string;
  /** Weekdays (0 = Sunday … 6 = Saturday) the event recurs on. */
  days: number[];
  /** 'HH:MM' — start of the event itself. */
  start: string;
  durationMinutes: number;
  /** Commute/prep buffer before the event (minutes). */
  bufferBeforeMinutes: number;
  /** Commute/prep buffer after the event (minutes). */
  bufferAfterMinutes: number;
}

/** profiles.settings (JSON) subset the validator reads. */
export interface UserSettings {
  availableHoursStart: string; // 'HH:MM'
  availableHoursEnd: string; // 'HH:MM'
}

const MINUTES_PER_DAY = 24 * 60;

/** 'HH:MM' → minutes since midnight; null when unparseable. */
function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const hours = Number(m[1]);
  const minutes = Number(m[2]);
  if (hours === 24 && minutes === 0) return 24 * 60;
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Weekday (0 = Sunday … 6 = Saturday) of the calendar date an ISO timestamp
 * starts with. Parsed from the date substring via Date.UTC so the result is
 * identical on every host timezone. null when the string has no date part.
 */
function weekdayOfDeadline(deadline: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
}

/** Effective window of one fixed event on one day: [start − before, start + duration + after]. */
function eventSpanMinutes(ev: FixedEvent): { start: number; end: number } | null {
  const start = toMinutes(ev.start);
  if (start === null || ev.durationMinutes <= 0) return null;
  const spanStart = Math.max(0, start - Math.max(0, ev.bufferBeforeMinutes));
  const spanEnd = Math.min(
    MINUTES_PER_DAY,
    start + ev.durationMinutes + Math.max(0, ev.bufferAfterMinutes),
  );
  return { start: spanStart, end: spanEnd };
}

/**
 * Deterministic rule engine (spec §6): runs after every routine mutation and
 * returns `violations[]` for the fixer loop (hard-capped at 3 iterations) or
 * for direct display. Empty input → `[]`.
 *
 * Rules:
 *  - overlap:          two flexible blocks strictly overlapping on the same day
 *                      (adjacent end/start is fine); violation names the later block.
 *  - fixed_collision:  a block strictly intersecting a fixed event's window
 *                      (including buffer_before/after), same day.
 *  - capacity:         per-day sum of block minutes exceeding the available
 *                      hours window minus that day's fixed events (incl.
 *                      buffers); one violation per day, naming the block that
 *                      crossed the line.
 *  - deadline:         a task scheduled after its deadline's weekday (within
 *                      the deadline's week; date granularity, 0 = Sunday).
 *  - orphan:           a block whose task_id is null or missing from `tasks`.
 *
 * Ordering is deterministic: blocks are sorted by (day, start, end, id) and
 * violations are emitted per block in rule order orphan → deadline →
 * fixed_collision → overlap → capacity.
 */
export function validateRoutine(
  blocks: ScheduleBlock[],
  fixed: FixedEvent[],
  tasks: Task[],
  settings: UserSettings,
): Violation[] {
  if (blocks.length === 0) return [];

  const taskById = new Map(tasks.map((t) => [t.id, t]));

  // Fixed-event windows grouped by weekday; buffers widen the window.
  const spansByDay = new Map<number, { start: number; end: number; title: string }[]>();
  for (const ev of fixed) {
    const span = eventSpanMinutes(ev);
    if (!span) continue;
    for (const day of ev.days) {
      const list = spansByDay.get(day) ?? [];
      list.push({ ...span, title: ev.title });
      spansByDay.set(day, list);
    }
  }

  // Available capacity per weekday; null = window unparseable → skip rule.
  const windowStart = toMinutes(settings.availableHoursStart);
  const windowEnd = toMinutes(settings.availableHoursEnd);
  const windowMinutes =
    windowStart !== null && windowEnd !== null && windowEnd > windowStart
      ? windowEnd - windowStart
      : null;
  /** capacity(day) = window − that day's fixed-event minutes (incl. buffers). */
  function capacityFor(day: number): number | null {
    if (windowMinutes === null) return null;
    const busy = (spansByDay.get(day) ?? []).reduce(
      (sum, span) => sum + (span.end - span.start),
      0,
    );
    return Math.max(0, windowMinutes - busy);
  }

  const sorted = [...blocks].sort(
    (a, b) =>
      a.day - b.day ||
      (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0) ||
      (toMinutes(a.end) ?? 0) - (toMinutes(b.end) ?? 0) ||
      a.id.localeCompare(b.id),
  );

  const violations: Violation[] = [];

  let currentDay = -1;
  let dayBlockMinutes = 0;
  let capacityEmitted = false;
  let maxFlexibleEnd = -1; // latest end among flexible blocks of currentDay

  for (const b of sorted) {
    if (b.day !== currentDay) {
      currentDay = b.day;
      dayBlockMinutes = 0;
      capacityEmitted = false;
      maxFlexibleEnd = -1;
    }
    const bStart = toMinutes(b.start) ?? 0;
    const bEnd = Math.max(bStart, toMinutes(b.end) ?? 0);

    // orphan / deadline ------------------------------------------------------
    const task = b.taskId !== null ? taskById.get(b.taskId) : undefined;
    if (b.taskId === null) {
      violations.push({
        rule: "orphan",
        blockId: b.id,
        message: `Block ${b.start}–${b.end} on day ${b.day} has no task assigned`,
      });
    } else if (!task) {
      violations.push({
        rule: "orphan",
        blockId: b.id,
        message: `Block ${b.start}–${b.end} on day ${b.day} references task ${b.taskId}, which does not exist`,
      });
    } else if (task.deadline !== null) {
      const deadlineDay = weekdayOfDeadline(task.deadline);
      if (deadlineDay !== null && b.day > deadlineDay) {
        violations.push({
          rule: "deadline",
          blockId: b.id,
          message: `Task "${task.title}" is scheduled on day ${b.day}, after its deadline ${task.deadline.slice(0, 10)}`,
        });
      }
    }

    // fixed_collision --------------------------------------------------------
    for (const span of spansByDay.get(b.day) ?? []) {
      if (bStart < span.end && span.start < bEnd) {
        violations.push({
          rule: "fixed_collision",
          blockId: b.id,
          message: `Block ${b.start}–${b.end} collides with fixed event "${span.title}" on day ${b.day} (including buffers)`,
        });
      }
    }

    // overlap (flexible blocks only — fixed-kind blocks are anchors) ---------
    if (b.kind === "flexible") {
      if (maxFlexibleEnd > bStart) {
        violations.push({
          rule: "overlap",
          blockId: b.id,
          message: `Block ${b.start}–${b.end} overlaps an earlier block on day ${b.day}`,
        });
      }
      maxFlexibleEnd = Math.max(maxFlexibleEnd, bEnd);
    }

    // capacity ---------------------------------------------------------------
    dayBlockMinutes += bEnd - bStart;
    if (!capacityEmitted) {
      const capacity = capacityFor(b.day);
      if (capacity !== null && dayBlockMinutes > capacity) {
        violations.push({
          rule: "capacity",
          blockId: b.id,
          message: `Day ${b.day} exceeds the available window: ${dayBlockMinutes} min scheduled > ${capacity} min capacity (window minus fixed events)`,
        });
        capacityEmitted = true;
      }
    }
  }

  return violations;
}
