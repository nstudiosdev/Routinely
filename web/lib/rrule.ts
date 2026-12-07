// Client-side RRULE builder for off-timings — the same day convention as the
// worker (`worker/src/validate/rules.ts`: 0 = Sunday … 6 = Saturday) and the
// same two-letter codes as the worker's `RRULE_WEEKDAY_CODES` (derived there
// from the day labels' first two letters: Sunday → "SU", … Saturday → "SA").
// Pure: no network, no DOM.

/** Two-letter BYDAY codes in day order: index 0 = Sunday ("SU") … 6 = "SA". */
export const RRULE_DAY_CODES: readonly string[] = [
  "SU",
  "MO",
  "TU",
  "WE",
  "TH",
  "FR",
  "SA",
];

/**
 * Builds `FREQ=WEEKLY;BYDAY=…` from day numbers (0 = Sunday … 6 = Saturday).
 * Days are deduped and emitted in day order. An empty selection returns
 * `null` so the form blocks submit — mirroring the worker's 1–7-day rule
 * (`routes/offtimes.ts` 422s a rule naming no day).
 */
export function buildRecurRule(days: number[]): string | null {
  const unique = [...new Set(days)]
    .filter((day) => Number.isInteger(day) && day >= 0 && day < RRULE_DAY_CODES.length)
    .sort((a, b) => a - b);
  if (unique.length === 0) return null;
  return `FREQ=WEEKLY;BYDAY=${unique.map((day) => RRULE_DAY_CODES[day]).join(",")}`;
}

/**
 * Reads weekday numbers back out of a `recurRule` (the BYDAY segment only) —
 * used to pre-fill the day chips in edit mode and to render day labels in
 * the list. Unknown tokens are ignored; a rule with no readable BYDAY day
 * yields `[]` (unlike the worker's collision-check fallback to every day —
 * for authoring, an unreadable rule designates nothing editable).
 */
export function daysFromRecurRule(recurRule: string): number[] {
  const match = /BYDAY=([A-Za-z,]*)/i.exec(recurRule);
  if (match === null) return [];
  const days = new Set<number>();
  for (const token of match[1].split(",")) {
    const code = /^(?:-?\d+)?([A-Za-z]{2})$/.exec(token.trim())?.[1]?.toUpperCase();
    if (code === undefined) continue;
    const day = RRULE_DAY_CODES.indexOf(code);
    if (day !== -1) days.add(day);
  }
  return [...days].sort((a, b) => a - b);
}
