// Day chips for the off-timing dialog — the mockup's `.daypick` row (toggle
// buttons with an `.on` state). Order is Sunday-first (0 = Sunday … 6 =
// Saturday, the worker convention in `validate/rules.ts`); each chip carries
// its full day name for screen readers.
"use client";

export const DAY_CHIP_LABELS: readonly string[] = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export interface DayChipsProps {
  selected: number[];
  onToggle: (day: number) => void;
}

export default function DayChips({
  selected,
  onToggle,
}: DayChipsProps): React.ReactElement {
  const active = new Set(selected);
  return (
    <div className="daypick" role="group" aria-label="Repeat on">
      {DAY_CHIP_LABELS.map((label, day) => (
        <button
          key={day}
          type="button"
          className={active.has(day) ? "on" : ""}
          aria-pressed={active.has(day)}
          aria-label={label}
          title={label}
          onClick={() => onToggle(day)}
        >
          {label.slice(0, 1)}
        </button>
      ))}
    </div>
  );
}
