// Empty-state call to action: no routine row exists yet.
//
// Task 23.5: a resolved generate response is handed back to the grid through
// `onGenerated` (WeekGrid passes `controller.reportGeneration`) so violations
// the bounded fixer could not repair reach the persistent warning banner.
// `routeGenerationResult` is the single resolve path shared with
// QuestionsPanel — and the headless seam the wiring test drives (no DOM
// renderer is installed, so the components themselves cannot be rendered).

"use client";

import { useState } from "react";
import {
  generateRoutine,
  seedWeek,
  type GenerateRoutineResult,
  type LatestRoutine,
} from "../../lib/api-routine.ts";
import { startOfWeekISO, todayISO } from "../../lib/completion.ts";

export interface GenerationHandlers {
  /** Grid hook: WeekGrid passes `controller.reportGeneration`. */
  onGenerated?: (result: GenerateRoutineResult) => void;
  /** Existing refetch contract (`RefreshProvider.refresh`) — fires once. */
  onChanged: () => void;
  /** `needs_questions` arm: re-render the questions form. */
  onQuestions?: (questions: LatestRoutine["questions"]) => void;
}

/**
 * Routes one resolved generate/regenerate response. Reporting does NOT fetch:
 * `reportGeneration` makes the response's blocks the grid truth, so the
 * caller's existing `onChanged` refetch stays the only reload — no double
 * refresh. A `needs_questions` response persisted nothing, so it only
 * re-renders the form and the controller keeps the last warning honest.
 */
export function routeGenerationResult(
  result: GenerateRoutineResult,
  handlers: GenerationHandlers,
): void {
  handlers.onGenerated?.(result);
  if (result.status === "needs_questions") {
    handlers.onQuestions?.(result.questions);
    return;
  }
  handlers.onChanged();
}

export type GenerateCTAProps = GenerationHandlers;

export default function GenerateCTA({
  onChanged,
  onQuestions,
  onGenerated,
}: GenerateCTAProps): React.ReactElement {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onGenerate(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await generateRoutine();
      // The generator writes the routine template; the board shows a private
      // week copy. Seed TODAY's week so the new draft is immediately visible
      // (new/future weeks start empty by design).
      if (result.status === "draft" && result.routineId !== null) {
        try {
          await seedWeek(result.routineId, startOfWeekISO(todayISO()), "template");
        } catch {
          // The current week auto-fills on its next load; the empty board also
          // offers "Use routine" as the fallback.
        }
      }
      routeGenerationResult(result, { onGenerated, onChanged, onQuestions });
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Generate failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="panel" style={{ textAlign: "center", padding: "28px 20px" }}>
      <h3>No routine yet</h3>
      <p className="note" style={{ margin: "6px 0 14px" }}>
        Generate your first week from your tasks and commitments.
      </p>
      {error ? (
        <p role="alert" className="add-err">
          {error}
        </p>
      ) : null}
      <button
        className="btn primary"
        type="button"
        disabled={pending}
        onClick={() => void onGenerate()}
      >
        {pending ? "Generating…" : "Generate routine"}
      </button>
    </div>
  );
}
