// Completion status for a routine block, derived from the day's milestones.
//
// A block's "submission" is the Daily milestone tick (the proof surface). When
// every milestone for the block's task on that calendar date is done, the
// block is green. When the block's end has passed and at least one milestone
// is still open, it is red. A task with no milestones on that date has nothing
// to submit, so it stays neutral rather than turning red un-cleara-bly.
//
// The routine is a weekly template; the grid maps day 0-6 onto the CURRENT
// week (Sunday first), which is the only date anchor the app has.

export type CompletionStatus = "done" | "overdue" | null;

export interface CompletionMilestone {
  taskId: string | null;
  day: string;
  done: boolean;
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

/** End-of-block Date on the block's calendar date. `end` may be 1440 (24:00). */
export function blockEndDate(
  weekStart: string,
  day: number,
  endMinutes: number,
): Date {
  const date = new Date(`${addDaysISO(weekStart, day)}T00:00:00`);
  date.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
  return date;
}

export function blockCompletion(
  block: { taskId: string | null; day: number; end: number },
  milestones: CompletionMilestone[],
  weekStart: string,
  now: Date = new Date(),
): CompletionStatus {
  if (block.taskId === null) return null;
  const date = addDaysISO(weekStart, block.day);
  const rows = milestones.filter(
    (milestone) => milestone.taskId === block.taskId && milestone.day === date,
  );
  if (rows.length === 0) return null;
  if (rows.every((milestone) => milestone.done)) return "done";
  return blockEndDate(weekStart, block.day, block.end).getTime() < now.getTime()
    ? "overdue"
    : null;
}
