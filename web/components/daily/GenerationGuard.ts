// Per-session per-day generation guard (Review Focus #5).
//
// A day that generates `[]` (201, zero rows) must NOT re-trigger on the next
// open: the set records every `userId:dayISO` a generate attempt was made for
// this session — including the zero-rows case and the malformed-output 422 —
// so the Daily screen calls the gateway at most once per user per day.

/** Every `userId:dayISO` a generate attempt was made for this session. */
export const generationGuard = new Set<string>();

export function guardKey(userId: string, dayISO: string): string {
  return `${userId}:${dayISO}`;
}

export function hasAttempted(userId: string, dayISO: string): boolean {
  return generationGuard.has(guardKey(userId, dayISO));
}

export function markAttempted(userId: string, dayISO: string): void {
  generationGuard.add(guardKey(userId, dayISO));
}

/** Test-only reset (the set is session-lived in the browser). */
export function clearGenerationGuard(): void {
  generationGuard.clear();
}

/** UTC date string the routes accept (`YYYY-MM-DD`). */
export function todayISO(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
