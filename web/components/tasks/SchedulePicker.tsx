// Date + start-time picker for the quick-add task row.
//
// The date is a strip of the selectable week days (the same window the native
// date input enforced). Start time opens the ClockPicker panel, which carries
// hour → minute → AM/PM on one dial while keeping the trigger button
// id="quick-start" so the surrounding form semantics are unchanged.

"use client";

import { useEffect, useRef, useState } from "react";
import { addDaysISO, todayISO } from "../../lib/completion.ts";
import ClockPicker, {
  formatTime12,
  parseStartTime,
} from "./ClockPicker.tsx";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTH_SHORT = [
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
];

function dayParts(dayISO: string): {
  weekday: string;
  weekdayLong: string;
  day: number;
  month: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayISO);
  if (match === null) {
    return { weekday: "", weekdayLong: "", day: 0, month: "" };
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  );
  const index = date.getUTCDay();
  return {
    weekday: WEEKDAY_SHORT[index],
    weekdayLong: WEEKDAY_LONG[index],
    day: date.getUTCDate(),
    month: MONTH_SHORT[date.getUTCMonth()],
  };
}

export interface SchedulePickerProps {
  date: string;
  dateMin: string;
  dateMax: string;
  start: string;
  duration: string;
  disabled: boolean;
  onDateChange: (date: string) => void;
  onStartChange: (start: string) => void;
  onDurationChange: (duration: string) => void;
}

export default function SchedulePicker({
  date,
  dateMin,
  dateMax,
  start,
  duration,
  disabled,
  onDateChange,
  onStartChange,
  onDurationChange,
}: SchedulePickerProps): React.ReactElement {
  const today = todayISO();
  const [clockOpen, setClockOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const days: string[] = [];
  for (let cursor = dateMin; cursor <= dateMax && days.length < 14; cursor = addDaysISO(cursor, 1)) {
    days.push(cursor);
  }

  const parsed = parseStartTime(start);
  const startLabel =
    start.trim() === ""
      ? "Set time"
      : parsed !== null
        ? formatTime12(parsed)
        : start;

  // Click outside closes the clock panel; Escape closes it first (capture
  // phase, so the surrounding modal doesn't swallow the key and close too).
  useEffect(() => {
    if (!clockOpen) return;
    function onPointerDown(event: MouseEvent): void {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setClockOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setClockOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [clockOpen]);

  function closeClock(): void {
    setClockOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <div className="quick-schedule" ref={wrapRef}>
      <div className="schedule-head">
        <span className="schedule-title">Schedule</span>
        <span className="schedule-optional">optional</span>
      </div>
      <div className="schedule-row">
        <div className="field sched-date">
          <span className="field-label" id="quick-date-label">
            Date
          </span>
          <div
            className="day-strip"
            role="group"
            aria-labelledby="quick-date-label"
          >
            {days.map((dayISO) => {
              const parts = dayParts(dayISO);
              const selected = dayISO === date;
              const isToday = dayISO === today;
              return (
                <button
                  key={dayISO}
                  type="button"
                  className={`day-pick${selected ? " on" : ""}${isToday ? " today" : ""}`}
                  aria-pressed={selected}
                  aria-label={`${parts.weekdayLong}, ${parts.day} ${parts.month}`}
                  title={`${parts.weekdayLong}, ${parts.day} ${parts.month}`}
                  disabled={disabled}
                  onClick={() => onDateChange(dayISO)}
                >
                  <span className="day-pick-w">{parts.weekday}</span>
                  <span className="day-pick-d">{parts.day}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="field sched-start">
          <label htmlFor="quick-start">Start</label>
          <button
            ref={triggerRef}
            id="quick-start"
            type="button"
            className={`time-trigger${start.trim() !== "" ? " set" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={clockOpen}
            disabled={disabled}
            onClick={() => setClockOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <span className="time-value">{startLabel}</span>
            <svg
              className="time-chev"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>

        <div className="field sched-duration">
          <label htmlFor="quick-duration">Minutes</label>
          <input
            id="quick-duration"
            type="number"
            min={15}
            max={480}
            step={15}
            inputMode="numeric"
            value={duration}
            disabled={disabled}
            onChange={(event) => onDurationChange(event.target.value)}
          />
        </div>
      </div>

      {clockOpen ? (
        <ClockPicker
          value={start}
          duration={duration}
          disabled={disabled}
          onChange={onStartChange}
          onDone={closeClock}
        />
      ) : null}
    </div>
  );
}
