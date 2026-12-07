// Quick-add row — mockup `.add-row`: Enter or Add validates non-empty,
// creates an obligation with 1 h/week, clears, and hands the row back.
"use client";

import { useState } from "react";
import { createTask, type Task } from "../../lib/api-tasks.ts";

export const QUICK_ADD_ERROR = "Enter a task title.";

export interface QuickAddProps {
  onAdded: (task: Task) => void;
  create?: (input: { title: string }) => Promise<{ task: Task }>;
}

async function quickCreate(
  title: string,
  create: QuickAddProps["create"],
): Promise<{ task: Task }> {
  const run = create ?? ((input: { title: string }) => createTask({ ...input, type: "obligation", estHoursPerWeek: 1 }));
  return run({ title });
}

export default function QuickAdd({ onAdded, create }: QuickAddProps): React.ReactElement {
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(): Promise<void> {
    const trimmed = title.trim();
    if (!trimmed) {
      setError(QUICK_ADD_ERROR);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const { task } = await quickCreate(trimmed, create);
      setTitle("");
      onAdded(task);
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
      {error ? <div className="add-err">{error}</div> : null}
    </>
  );
}
