// Day navigator — always emits an explicit UTC `YYYY-MM-DD` string (the only
// day format the worker accepts); the Daily screen generates for today only.

"use client";

const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_ISO_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Shifts an explicit `YYYY-MM-DD` by whole UTC days (month-safe). */
export function addDaysISO(dayISO: string, delta: number): string {
  const match = DAY_ISO_PATTERN.exec(dayISO);
  if (!match) throw new Error(`addDaysISO: expected YYYY-MM-DD, got "${dayISO}"`);
  const shifted = new Date(
    Date.UTC(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      12,
    ) + delta * DAY_MS,
  );
  return shifted.toISOString().slice(0, 10);
}

export interface DayNavProps {
  dayISO: string;
  todayISO: string;
  onChange: (dayISO: string) => void;
}

export default function DayNav({
  dayISO,
  todayISO,
  onChange,
}: DayNavProps): React.ReactElement {
  const isToday = dayISO === todayISO;
  return (
    <nav className="day-nav" aria-label="Choose day">
      <button
        className="btn nav-arrow"
        type="button"
        aria-label="Previous day"
        onClick={() => onChange(addDaysISO(dayISO, -1))}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <button
        className="btn nav-today"
        type="button"
        disabled={isToday}
        onClick={() => onChange(todayISO)}
      >
        {isToday ? "Today" : "Go to today"}
      </button>
      <button
        className="btn nav-arrow"
        type="button"
        aria-label="Next day"
        onClick={() => onChange(addDaysISO(dayISO, 1))}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m9 18 6-6-6-6" />
        </svg>
      </button>
    </nav>
  );
}
