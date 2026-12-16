// Questions panel: the worker needs answers before it can draft.
// One input per question; submit feeds `{ answers }` back into generate.
//
// Task 23.5: the resolved response goes through the shared
// `routeGenerationResult` seam so `onGenerated` (WeekGrid's
// `controller.reportGeneration`) sees every generate outcome, exactly as the
// GenerateCTA arm does.

"use client";

import { useState } from "react";
import { generateRoutine, seedWeek } from "../../lib/api-routine.ts";
import { startOfWeekISO, todayISO } from "../../lib/completion.ts";
import { ANSWER_MAX } from "../../lib/limits.ts";
import {
  routeGenerationResult,
  type GenerationHandlers,
} from "./GenerateCTA.tsx";

export interface QuestionsPanelProps extends GenerationHandlers {
  questions: string[];
}

export default function QuestionsPanel({
  questions,
  onChanged,
  onQuestions,
  onGenerated,
}: QuestionsPanelProps): React.ReactElement {
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setAnswer(index: number, value: string): void {
    setAnswers((previous) => previous.map((entry, i) => (i === index ? value : entry)));
  }

  async function onSubmit(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      const result = await generateRoutine({ answers });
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
    <div className="panel" style={{ padding: "20px" }}>
      <h3>A few questions first</h3>
      <p className="note" style={{ margin: "6px 0 12px" }}>
        The assistant needs these answers before it can draft your week.
      </p>
      {questions.map((question, index) => (
        <div className="field" key={index} style={{ marginBottom: 10 }}>
          <label htmlFor={`routine-q-${index}`}>{question}</label>
          <input
            id={`routine-q-${index}`}
            type="text"
            maxLength={ANSWER_MAX}
            value={answers[index] ?? ""}
            onChange={(event) => setAnswer(index, event.target.value)}
          />
        </div>
      ))}
      {error ? (
        <p role="alert" className="add-err">
          {error}
        </p>
      ) : null}
      <button
        className="btn primary"
        type="button"
        disabled={pending}
        onClick={() => void onSubmit()}
      >
        {pending ? "Generating…" : "Answer and generate"}
      </button>
    </div>
  );
}
