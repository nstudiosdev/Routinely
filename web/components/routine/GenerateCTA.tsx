// Empty-state call to action: no routine row exists yet.

"use client";

import { useState } from "react";
import {
  generateRoutine,
  type LatestRoutine,
} from "../../lib/api-routine.ts";

export interface GenerateCTAProps {
  onChanged: () => void;
  onQuestions?: (questions: LatestRoutine["questions"]) => void;
}

export default function GenerateCTA({ onChanged, onQuestions }: GenerateCTAProps): React.ReactElement {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onGenerate(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await generateRoutine();
      if (result.status === "needs_questions") {
        onQuestions?.(result.questions);
      } else {
        onChanged();
      }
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
        Generate your first week from your tasks and off-timings.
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
