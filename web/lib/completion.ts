// Rolling 7-day window and per-occurrence completion.
//
// The routine is a weekly template, but the dashboard is a rolling window:
// the first column is TODAY and the last is six days ahead. When a day ends,
// the window slides one day to the right (the auto-roll lives in WeekGrid).
//
// Each block row stores a weekday (0 = Sunday … 6 = Saturday); it appears in
// the one column whose date has that weekday. Completion is stored per
// (block, calendar date) in `block_submissions`, so the same template row can
// be done today and open on its next occurrence.
//
// Rules:
//  - submitted for that block/date             -> "done" (green)
//  - not submitted and the block's end passed   -> "overdue" (red)
//  - otherwise                                  -> null (neutral)

export type CompletionStatus = "done" | "overdue" | null;

export interface CompletionSubmission {
  blockId: string;
  day: string;
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Today's local date, YYYY-MM-DD. The dashboard's first column. */
export function todayISO(now: Date = new Date()): string {
  return isoDate(now);
}

/** `iso` + N days, as YYYY-MM-DD (local date arithmetic). */
export function addDaysISO(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

/** Weekday of a YYYY-MM-DD date (0 = Sunday … 6 = Saturday). */
export function weekdayOf(iso: string): number {
  return new Date(`${iso}T00:00:00`).getDay();
}

/** The Sunday that starts the calendar week containing `iso`. */
export function startOfWeekISO(iso: string): string {
  return addDaysISO(iso, -weekdayOf(iso));
}

/** The weekday of grid column `offset` (0 = first column = today). */
export function columnWeekday(windowStart: string, offset: number): number {
  return (weekdayOf(windowStart) + offset) % 7;
}

/** The date a block with `weekday` occurs in this rolling window. */
export function blockDate(windowStart: string, weekday: number): string {
  const offset = (weekday - weekdayOf(windowStart) + 7) % 7;
  return addDaysISO(windowStart, offset);
}

/** End-of-block Date on the occurrence date. `end` may be 1440 (24:00). */
export function blockEndDate(dateISO: string, endMinutes: number): Date {
  const date = new Date(`${dateISO}T00:00:00`);
  date.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
  return date;
}

export function blockCompletion(
  block: { id: string; day: number; end: number },
  submissions: CompletionSubmission[],
  windowStart: string,
  now: Date = new Date(),
): CompletionStatus {
  const date = blockDate(windowStart, block.day);
  if (
    submissions.some(
      (submission) => submission.blockId === block.id && submission.day === date,
    )
  ) {
    return "done";
  }
  return blockEndDate(date, block.end).getTime() < now.getTime()
    ? "overdue"
    : null;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** "Dec 12 to Dec 18, 2026" for the rolling-window bar. */
export function weekLabel(windowStart: string): string {
  const start = new Date(`${windowStart}T00:00:00`);
  const end = new Date(`${addDaysISO(windowStart, 6)}T00:00:00`);
  return `${MONTHS[start.getMonth()]} ${start.getDate()} to ${MONTHS[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
}

/** "Sat 12 Dec" for the block dialog's occurrence date. */
export function dateLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
  return `${days[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** Day-of-month for grid column `offset` ("12" for the first day). */
export function dayOfMonth(windowStart: string, offset: number): number {
  return new Date(`${addDaysISO(windowStart, offset)}T00:00:00`).getDate();
}
