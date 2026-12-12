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

export const QUICK_ADD_ERROR = "Enter a task title.";

export interface QuickAddProps {
  onAdded: (task: Task) => void;
  create?: (input: { title: string }) => Promise<{ task: Task }>;
  schedule?: (input: CreateBlockInput) => Promise<unknown>;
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
}: QuickAddProps): React.ReactElement {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayISO());
  const [start, setStart] = useState("");
  const [duration, setDuration] = useState("60");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayISO();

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
      const endMinutes = startMinutes + durationMinutes;
      if (endMinutes > 24 * 60) {
        setError("That block would run past midnight.");
        return;
      }
      if (date < today || date > addDaysISO(today, 6)) {
        setError("Pick a date in the next 7 days.");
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
      };
    }

    setError(null);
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
          value={title}
          disabled={busy}
          onChange={(event) => {
            setTitle(event.target.value);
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

      <div className="quick-schedule">
        <div className="field">
          <label htmlFor="quick-date">Date</label>
          <input
            id="quick-date"
            type="date"
            min={today}
            max={addDaysISO(today, 6)}
            value={date}
            disabled={busy}
            onChange={(event) => setDate(event.target.value)}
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
            onChange={(event) => setStart(event.target.value)}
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
            onChange={(event) => setDuration(event.target.value)}
          />
        </div>
      </div>
      <p className="note">
        Leave Start empty to add a task without a block.
      </p>

      {error ? <div className="add-err">{error}</div> : null}
    </>
  );
}
