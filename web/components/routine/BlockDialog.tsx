// Block detail dialog: opened by clicking a routine block.
//
// Shows the task name and description, and lets the user set the block's day,
// start time and exact duration (hours + minutes, minutes step 15 but any
// value can be typed). "Done" persists via the exact-placement PUT endpoint;
// the worker still rejects overlaps and anything outside the preset window.
//
// Minute precision is intentional here: drag and resize stay on the 15-minute
// grid, while the dialog can express values like 1 h 2 min.

"use client";

import { useEffect, useState } from "react";
import type { RoutineBlock } from "../../lib/api-routine.ts";
import {
  DAY_LABELS,
  WEEK_COLUMN_ORDER,
  formatDuration,
} from "../../lib/slots.ts";

export interface BlockDialogProps {
  block: RoutineBlock;
  task?: { title: string; description: string } | null;
  dayWindow: { start: number; end: number };
  onClose: () => void;
  onSave: (day: number, startMinutes: number, endMinutes: number) => Promise<void>;
}

function hhmm(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function parseHHMM(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export default function BlockDialog({
  block,
  task,
  dayWindow,
  onClose,
  onSave,
}: BlockDialogProps): React.ReactElement {
  const initialDuration = Math.max(block.end - block.start, 1);
  const [day, setDay] = useState(block.day);
  const [startText, setStartText] = useState(hhmm(block.start));
  const [hours, setHours] = useState(String(Math.floor(initialDuration / 60)));
  const [minutes, setMinutes] = useState(String(initialDuration % 60));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const start = parseHHMM(startText);
  const hoursNumber = Math.max(0, Math.min(23, Math.round(Number(hours) || 0)));
  const minutesNumber = Math.max(0, Math.min(59, Math.round(Number(minutes) || 0)));
  const duration = hoursNumber * 60 + minutesNumber;
  const end = start === null ? null : start + duration;
  const valid =
    start !== null &&
    duration >= 1 &&
    end !== null &&
    start >= dayWindow.start &&
    end <= dayWindow.end;
  const reason =
    start === null
      ? "Enter a start time like 09:30."
      : duration < 1
        ? "Duration must be at least 1 minute."
        : end !== null && start < dayWindow.start
          ? "Start is before the available window."
          : end !== null && end > dayWindow.end
            ? "The block would end after the available window."
            : null;

  async function onDone(): Promise<void> {
    if (!valid || start === null || end === null) return;
    setPending(true);
    setError(null);
    try {
      await onSave(day, start, end);
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Could not save.");
      setPending(false);
    }
  }

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Block details">
        <div className="dialog-head">
          <h3>{task?.title ?? (block.kind === "fixed" ? "Fixed block" : "Block")}</h3>
          <button className="btn ghost small" type="button" onClick={onClose}>
            Close
          </button>
        </div>

        <p className="sub" style={{ minHeight: "16px" }}>
          {task?.description && task.description.trim() !== ""
            ? task.description
            : "No description."}
        </p>

        <div className="field">
          <label>Day</label>
          <div className="daypick">
            {WEEK_COLUMN_ORDER.map((dayNumber) => (
              <button
                key={dayNumber}
                type="button"
                className={day === dayNumber ? "on" : ""}
                aria-pressed={day === dayNumber}
                onClick={() => setDay(dayNumber)}
              >
                {DAY_LABELS[dayNumber]?.slice(0, 3)}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <div className="field" style={{ flex: "1 1 120px" }}>
            <label htmlFor="block-start">Starts</label>
            <input
              id="block-start"
              type="time"
              step={60}
              value={startText}
              disabled={pending}
              onChange={(event) => setStartText(event.target.value)}
            />
          </div>
          <div className="field" style={{ flex: "1 1 90px" }}>
            <label htmlFor="block-hours">Hours</label>
            <input
              id="block-hours"
              type="number"
              min={0}
              max={23}
              step={1}
              inputMode="numeric"
              value={hours}
              disabled={pending}
              onChange={(event) => setHours(event.target.value)}
            />
          </div>
          <div className="field" style={{ flex: "1 1 90px" }}>
            <label htmlFor="block-minutes">Minutes</label>
            <input
              id="block-minutes"
              type="number"
              min={0}
              max={59}
              step={15}
              inputMode="numeric"
              value={minutes}
              disabled={pending}
              onChange={(event) => setMinutes(event.target.value)}
            />
          </div>
        </div>

        <p className="note">
          {start !== null && end !== null
            ? `${hhmm(start)} to ${hhmm(end)} · ${formatDuration(duration)}`
            : `${formatDuration(duration)}`}
        </p>

        {reason !== null ? (
          <p className="note" role="status">
            {reason}
          </p>
        ) : null}
        {error !== null ? (
          <p role="alert" className="add-err">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={!valid || pending}
            onClick={() => void onDone()}
          >
            {pending ? "Saving…" : "Done"}
          </button>
        </div>
      </div>
    </div>
  );
}
