// Block detail dialog: opened by clicking a routine block.
//
// Shows the occurrence date and task, and lets the user:
//  - edit the task title and description (persisted to the task row),
//  - set the block's day, start time and exact duration (hours + minutes),
//  - Submit / undo the submission for this occurrence (green / red on the grid).
//
// Minute precision is intentional: drag and resize stay on the 15-minute grid,
// while the dialog can express values like 1 h 2 min. The worker still rejects
// overlaps and anything outside the preset window.

"use client";

import { useEffect, useState } from "react";
import type { RoutineBlock } from "../../lib/api-routine.ts";
import { dateLabel, todayISO } from "../../lib/completion.ts";
import { DESCRIPTION_MAX, TASK_TITLE_MAX } from "../../lib/limits.ts";
import {
  DAY_LABELS,
  WEEK_COLUMN_ORDER,
  formatDuration,
} from "../../lib/slots.ts";

export interface BlockDialogProps {
  block: RoutineBlock;
  task?: { title: string; description: string } | null;
  dayWindow: { start: number; end: number };
  /** The occurrence date, YYYY-MM-DD, for this block in the displayed week. */
  date: string;
  /** Date for one weekday in the displayed window (past days are locked). */
  dateForDay: (weekday: number) => string;
  submitted: boolean;
  onToggleSubmission: (submitted: boolean) => void;
  onSaveTask: (title: string, description: string) => Promise<void>;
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
  date,
  dateForDay,
  submitted,
  onToggleSubmission,
  onSaveTask,
  onClose,
  onSave,
}: BlockDialogProps): React.ReactElement {
  const initialDuration = Math.max(block.end - block.start, 1);
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [day, setDay] = useState(block.day);
  const [startText, setStartText] = useState(hhmm(block.start));
  const [hours, setHours] = useState(String(Math.floor(initialDuration / 60)));
  const [minutes, setMinutes] = useState(String(initialDuration % 60));
  const [pending, setPending] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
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
  const selectedDayDate = dateForDay(day);
  const pastDay = selectedDayDate < todayISO();
  const valid =
    start !== null &&
    duration >= 1 &&
    end !== null &&
    !pastDay &&
    start >= dayWindow.start &&
    end <= dayWindow.end;
  const reason = pastDay
    ? "That day has passed. Pick today or a later day."
    : start === null
      ? "Enter a start time like 09:30."
      : duration < 1
        ? "Duration must be at least 1 minute."
        : end !== null && start < dayWindow.start
          ? "Start is before the available window."
          : end !== null && end > dayWindow.end
            ? "The block would end after the available window."
            : null;

  async function onToggle(): Promise<void> {
    setPendingSubmit(true);
    setError(null);
    try {
      onToggleSubmission(!submitted);
    } finally {
      setPendingSubmit(false);
    }
  }

  async function onDone(): Promise<void> {
    if (!valid || pastDay || start === null || end === null) return;
    if (task !== null && task !== undefined && title.trim() === "") {
      setError("Task title cannot be empty.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      if (task !== null && task !== undefined) {
        await onSaveTask(title.trim(), description.trim());
      }
      await onSave(day, start, end);
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Could not save.");
      setPending(false);
    }
  }

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Task Details">
        <div className="dialog-head">
          <h3>Task Details</h3>
        </div>

        <p className="note mono">{dateLabel(date)}</p>

        {task !== null && task !== undefined ? (
          <>
            <div className="field">
              <label htmlFor="block-title">Task</label>
              <input
                id="block-title"
                type="text"
                maxLength={TASK_TITLE_MAX}
                value={title}
                disabled={pending}
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="block-description">Description</label>
              <textarea
                id="block-description"
                rows={3}
                maxLength={DESCRIPTION_MAX}
                value={description}
                disabled={pending}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </>
        ) : (
          <p className="sub">This block has no linked task.</p>
        )}

        <div className="field">
          <label>Day</label>
          <div className="daypick">
            {WEEK_COLUMN_ORDER.map((dayNumber) => {
              const dayPast = dateForDay(dayNumber) < todayISO();
              return (
                <button
                  key={dayNumber}
                  type="button"
                  className={day === dayNumber ? "on" : ""}
                  aria-pressed={day === dayNumber}
                  disabled={dayPast}
                  title={dayPast ? "That day has passed" : undefined}
                  onClick={() => setDay(dayNumber)}
                >
                  {DAY_LABELS[dayNumber]?.slice(0, 3)}
                </button>
              );
            })}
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

        <div className="submit-row">
          {submitted ? (
            <>
              <span className="submit-state done">Submitted</span>
              <button
                className="btn ghost small"
                type="button"
                disabled={pendingSubmit}
                onClick={() => void onToggle()}
              >
                Undo
              </button>
            </>
          ) : (
            <button
              className="btn primary"
              type="button"
              disabled={pendingSubmit}
              onClick={() => void onToggle()}
            >
              {pendingSubmit ? "Submitting…" : "Submit block"}
            </button>
          )}
        </div>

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
