// Week dates and per-occurrence completion.
//
// The routine is a weekly template, so the grid is anchored to a real week
// (Sunday first). Every block occurrence gets a calendar date; completion is
// stored per (block, date) in `block_submissions`, so the same template row
// can be done this week and open next week.
//
// Rules:
//  - submitted for that block/date            -> "done" (green)
//  - not submitted and the block's end passed  -> "overdue" (red)
//  - otherwise                                 -> null (neutral)
//
// This is independent of the Daily milestones: the block dialog's Submit
// button is the direct action, so a task with no milestones can still be
// submitted (and an unsubmitted past block is visibly late).

export type CompletionStatus = "done" | "overdue" | null;

export interface CompletionSubmission {
  blockId: string;
  day: string;
}

function isoDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Sunday of the week containing `now`, as YYYY-MM-DD (local date). */
export function weekStartISO(now: Date = new Date()): string {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - date.getDay());
  return isoDate(date);
}

/** `iso` + N days, as YYYY-MM-DD (local date arithmetic). */
export function addDaysISO(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

/** The calendar date of one grid day in the anchored week. */
export function dayISO(weekStart: string, day: number): string {
  return addDaysISO(weekStart, day);
}

/** End-of-block Date on the block's calendar date. `end` may be 1440 (24:00). */
export function blockEndDate(
  weekStart: string,
  day: number,
  endMinutes: number,
): Date {
  const date = new Date(`${dayISO(weekStart, day)}T00:00:00`);
  date.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
  return date;
}

export function blockCompletion(
  block: { id: string; day: number; end: number },
  submissions: CompletionSubmission[],
  weekStart: string,
  now: Date = new Date(),
): CompletionStatus {
  const date = dayISO(weekStart, block.day);
  if (
    submissions.some(
      (submission) => submission.blockId === block.id && submission.day === date,
    )
  ) {
    return "done";
  }
  return blockEndDate(weekStart, block.day, block.end).getTime() < now.getTime()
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

/** "Dec 6 to Dec 12, 2026" for the week navigator. */
export function weekLabel(weekStart: string): string {
  const start = new Date(`${weekStart}T00:00:00`);
  const end = new Date(`${addDaysISO(weekStart, 6)}T00:00:00`);
  return `${MONTHS[start.getMonth()]} ${start.getDate()} to ${MONTHS[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
}

/** "Sat 12 Dec" for the block dialog's occurrence date. */
export function dateLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
  return `${days[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** Day-of-month for one grid column ("7" for Dec 7). */
export function dayOfMonth(weekStart: string, day: number): number {
  return new Date(`${dayISO(weekStart, day)}T00:00:00`).getDate();
}
