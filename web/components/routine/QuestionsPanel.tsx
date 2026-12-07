// Questions panel: the worker needs answers before it can draft.
// One input per question; submit feeds `{ answers }` back into generate.

"use client";

import { useState } from "react";
import {
  generateRoutine,
  type LatestRoutine,
} from "../../lib/api-routine.ts";

export interface QuestionsPanelProps {
  questions: string[];
  onChanged: () => void;
  onQuestions?: (questions: LatestRoutine["questions"]) => void;
}

export default function QuestionsPanel({
  questions,
  onChanged,
  onQuestions,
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
