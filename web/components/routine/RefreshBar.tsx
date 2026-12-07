// Routine action bar: Generate / Regenerate / Accept + manual refresh.
//
// Every action round-trips through the worker, then calls `onChanged` (the
// grid's `refresh()`) so the grid re-reads server truth. A generate that
// comes back `needs_questions` hands its questions to `onQuestions` instead
// of refreshing — there is no stored row to re-read yet.

"use client";

import { useState } from "react";
import {
  acceptRoutine,
  generateRoutine,
  regenerateRoutine,
  type LatestRoutine,
} from "../../lib/api-routine.ts";

export interface RefreshBarProps {
  routineId: string | null;
  status: string | null;
  onChanged: () => void;
  onQuestions?: (questions: LatestRoutine["questions"]) => void;
}

export default function RefreshBar({
  routineId,
  status,
  onChanged,
  onQuestions,
}: RefreshBarProps): React.ReactElement {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: string, work: () => Promise<void>): Promise<void> {
    setPending(action);
    setError(null);
    try {
      await work();
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : `${action} failed.`);
    } finally {
      setPending(null);
    }
  }

  function afterGenerate(result: Awaited<ReturnType<typeof generateRoutine>>): void {
    if (result.status === "needs_questions") {
      onQuestions?.(result.questions);
    } else {
      onChanged();
    }
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      {error ? (
        <span role="alert" className="add-err" style={{ margin: 0 }}>
          {error}
        </span>
      ) : null}
      {routineId === null ? (
        <button
          className="btn primary small"
          type="button"
          disabled={pending !== null}
          onClick={() =>
            void run("Generate", async () => {
              afterGenerate(await generateRoutine());
            })
          }
        >
          {pending === "Generate" ? "Generating…" : "Generate"}
        </button>
      ) : (
        <>
          <button
            className="btn ghost small"
            type="button"
            disabled={pending !== null}
            onClick={() =>
              void run("Regenerate", async () => {
                afterGenerate(await regenerateRoutine(routineId));
              })
            }
          >
            {pending === "Regenerate" ? "Regenerating…" : "Regenerate"}
          </button>
          {status !== "active" ? (
            <button
              className="btn primary small"
              type="button"
              disabled={pending !== null}
              onClick={() =>
                void run("Accept", async () => {
                  await acceptRoutine(routineId);
                  onChanged();
                })
              }
            >
              {pending === "Accept" ? "Accepting…" : "Accept"}
            </button>
          ) : null}
        </>
      )}
      <button
        className="btn ghost small"
        type="button"
        aria-label="Refresh the week grid"
        disabled={pending !== null}
        onClick={onChanged}
      >
        Refresh
      </button>
    </div>
  );
}
