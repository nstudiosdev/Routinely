// Quick-add row — mockup `.add-row`: Enter or Add validates non-empty,
// creates an obligation with 1 h/week, clears, and hands the row back.
//
// Optional schedule: when a start time is set, the task is also given a block
// on that date/time in the current routine (same day/weekday the user entered).
// Leaving the start empty keeps the old behavior: the task is unscheduled.

"use client";

import { useState } from "react";
import { createTask, type Task } from "../../lib/api-tasks.ts";
import {
  createBlock as createBlockApi,
  type CreateBlockInput,
} from "../../lib/api-routine.ts";
import { addDaysISO, todayISO, weekdayOf } from "../../lib/completion.ts";
import { TASK_TITLE_MAX } from "../../lib/limits.ts";

export const QUICK_ADD_ERROR = "Enter a task title.";

export interface QuickAddProps {
  onAdded: (task: Task) => void;
  create?: (input: { title: string }) => Promise<{ task: Task }>;
  schedule?: (input: CreateBlockInput) => Promise<unknown>;
  /** Board week the Tasks popup was opened from; new blocks join that week. */
  weekStart?: string;
}

async function quickCreate(
  title: string,
  create: QuickAddProps["create"],
): Promise<{ task: Task }> {
  const run = create ?? ((input: { title: string }) => createTask({ ...input, type: "obligation", estHoursPerWeek: 1 }));
  return run({ title });
}

function parseClock(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export default function QuickAdd({
  onAdded,
  create,
  schedule,
  weekStart,
}: QuickAddProps): React.ReactElement {
  const today = todayISO();
  const weekEnd = weekStart === undefined ? addDaysISO(today, 6) : addDaysISO(weekStart, 6);
  const dateMin =
    weekStart === undefined ? today : weekStart < today ? today : weekStart;
  const dateMax = weekEnd;
  const defaultDate =
    weekStart !== undefined && today >= weekStart && today <= weekEnd
      ? today
      : dateMin;

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState("");
  const [duration, setDuration] = useState("60");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    const trimmed = title.trim();
    if (!trimmed) {
      setError(QUICK_ADD_ERROR);
      return;
    }

    // Validate the optional schedule BEFORE creating the task, so a bad time
    // never leaves a task behind without its block.
    let blockInput: Omit<CreateBlockInput, "taskId"> | null = null;
    if (start.trim() !== "") {
      const startMinutes = parseClock(start.trim());
      const durationMinutes = Number.parseInt(duration, 10);
      if (startMinutes === null) {
        setError("Enter a start time like 17:00.");
        return;
      }
      if (!Number.isFinite(durationMinutes) || durationMinutes < 15) {
        setError("Duration must be at least 15 minutes.");
        return;
      }
      if (durationMinutes > 480) {
        setError("Duration must be 8 hours (480 minutes) or less.");
        return;
      }
      const endMinutes = startMinutes + durationMinutes;
      if (endMinutes > 24 * 60) {
        setError("That block would run past midnight.");
        return;
      }
      if (date < dateMin || date > dateMax) {
        setError(
          weekStart === undefined
            ? "Pick a date in the next 7 days."
            : "Pick a date in the week you're viewing.",
        );
        return;
      }
      if (date === today) {
        const now = new Date();
        if (endMinutes <= now.getHours() * 60 + now.getMinutes()) {
          setError("That time has already passed today.");
          return;
        }
      }
      blockInput = {
        day: weekdayOf(date),
        startMinutes,
        endMinutes,
        ...(weekStart === undefined ? {} : { weekStart }),
      };
    }

    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const { task } = await quickCreate(trimmed, create);
      setTitle("");

      let scheduleError: string | null = null;
      if (blockInput !== null) {
        try {
          await (schedule ?? createBlockApi)({ taskId: task.id, ...blockInput });
        } catch (unknown) {
          scheduleError =
            unknown instanceof Error
              ? unknown.message
              : "the block could not be created.";
        }
      }

      // Adds the task locally and refreshes the grid once the block exists.
      onAdded(task);
      if (scheduleError !== null) {
        setError(`Task added, but the block was not: ${scheduleError}`);
      } else if (blockInput === null) {
        setNotice("Task added. No block was placed because Start is empty.");
      } else {
        setNotice("Task and block added.");
      }
    } catch {
      setError("Could not add the task.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="add-row">
        <input
          className={error ? "err" : ""}
          placeholder="Add a task…"
          aria-label="Add a task"
          maxLength={TASK_TITLE_MAX}
          value={title}
          disabled={busy}
          onChange={(event) => {
            setTitle(event.target.value);
            setNotice(null);
            if (event.target.value.trim()) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void submit();
          }}
        />
        <button className="btn primary" disabled={busy} onClick={() => void submit()}>
          Add
        </button>
      </div>

      {error ? <div className="add-err">{error}</div> : null}
      {notice ? <p className="note" role="status">{notice}</p> : null}

      <div className="quick-schedule">
        <div className="field">
          <label htmlFor="quick-date">Date</label>
          <input
            id="quick-date"
            type="date"
            min={dateMin}
            max={dateMax}
            value={date}
            disabled={busy}
            onChange={(event) => {
              setDate(event.target.value);
              setNotice(null);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="quick-start">Start</label>
          <input
            id="quick-start"
            type="time"
            step={60}
            value={start}
            disabled={busy}
            onChange={(event) => {
              setStart(event.target.value);
              setNotice(null);
            }}
          />
        </div>
        <div className="field">
          <label htmlFor="quick-duration">Minutes</label>
          <input
            id="quick-duration"
            type="number"
            min={15}
            max={480}
            step={15}
            inputMode="numeric"
            value={duration}
            disabled={busy}
            onChange={(event) => {
              setDuration(event.target.value);
              setNotice(null);
            }}
          />
        </div>
      </div>
      <p className="note">
        Set a Start time to place a block on the board; leave it empty to add
        an unscheduled task.
      </p>
    </>
  );
}
