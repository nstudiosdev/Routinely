// Chat transcript: full UI history plus the live streaming bubble (server
// calls run 5–75 s, so the pane shows progress instead of a frozen log).
//
// While a round runs, `streaming` carries the transient delta text, `progress`
// the compact tool lines ("✓ moved block to Monday 21:00") and `activity` the
// latest Task 16 frame ("Calling the assistant… (round 2)" / "Running
// generate_routine…"). All three are display-only: the controller clears them
// when `done.reply` (or an error) arrives, so a `needs_questions` round whose
// `tool_start` never gets a completion frame cannot leave a stuck line.
//
// With no transcript yet the pane shows an invitation plus example requests;
// picking one only fills the composer (`onSuggestion`) — it never sends. The
// changes card from the last round renders as the closing entry of the
// transcript, where the reply that describes it lives.

"use client";

import type { ChatChange } from "../../lib/api-chat.ts";
import type { ChatMessage } from "./ChatPane.tsx";
import ChangesBanner from "./ChangesBanner.tsx";

interface Starter {
  icon: "move" | "plan" | "ask" | "rest";
  title: string;
  prompt: string;
}

const STARTERS: Starter[] = [
  {
    icon: "move",
    title: "Move a block",
    prompt: "Move my hardest task to the morning.",
  },
  {
    icon: "plan",
    title: "Shape the week",
    prompt: "Plan two focus blocks this week.",
  },
  {
    icon: "ask",
    title: "Ask about your week",
    prompt: "What does my busiest day look like?",
  },
  {
    icon: "rest",
    title: "Protect time",
    prompt: "Keep Sunday light.",
  },
];

function StarterIcon({ icon }: { icon: Starter["icon"] }): React.ReactElement {
  switch (icon) {
    case "move":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M5 9l-3 3 3 3M2 12h13M19 5v14M19 5l3 3M19 5l-3 3" />
        </svg>
      );
    case "plan":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="3" y="4" width="18" height="17" rx="3" />
          <path d="M8 2v4M16 2v4M3 10h18M8 15h4" />
        </svg>
      );
    case "ask":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1 1-1.1 1.8v.3M12 17h.01" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
        </svg>
      );
  }
}

export default function MessageList({
  transcript,
  sending,
  streaming = "",
  activity = "",
  progress = [],
  changes = [],
  onSuggestion,
  onDismissChanges,
}: {
  transcript: ChatMessage[];
  sending: boolean;
  /** TRANSIENT streamed text for the in-flight round (already sanitized). */
  streaming?: string;
  /** TRANSIENT latest activity frame, shown instead of the bare pulse. */
  activity?: string;
  /** Compact progress lines from tool calls in the in-flight round. */
  progress?: string[];
  /** Changes applied by the last settled round, shown as its closing entry. */
  changes?: ChatChange[];
  /** Fills the composer with an example request (never sends). */
  onSuggestion?: (prompt: string) => void;
  onDismissChanges?: () => void;
}): React.ReactElement {
  const empty = transcript.length === 0 && !sending;

  return (
    // The container is NOT the announcing live region: streamed tokens arrive
    // many times per second, so politeness belongs to the committed rows
    // below (one announcement per finished turn) and the in-flight bubble
    // opts out entirely.
    <div className="log" role="log" aria-label="Assistant conversation" aria-live="off">
      {empty ? (
        <div className="chat-empty">
          <span className="chat-empty-mark" aria-hidden="true" />
          <h2>
            What should we <em>change</em>?
          </h2>
          <p>
            Tell the assistant in plain words. It edits the board, tasks and
            commitments, then reports what moved.
          </p>
          <div className="chat-starters" role="group" aria-label="Example requests">
            {STARTERS.map((starter) => (
              <button
                key={starter.title}
                type="button"
                className="chat-starter"
                onClick={() => onSuggestion?.(starter.prompt)}
              >
                <span className="chat-starter-icon">
                  <StarterIcon icon={starter.icon} />
                </span>
                <span className="chat-starter-text">
                  <b>{starter.title}</b>
                  <span>{starter.prompt}</span>
                </span>
                <span className="chat-starter-go" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </button>
            ))}
          </div>
          <p className="chat-empty-cap">
            Moves and resizes blocks · edits tasks and commitments · ticks
            milestones
          </p>
        </div>
      ) : null}

      {transcript.map((turn) => (
        <div
          key={turn.id}
          className={`chat-turn ${turn.role === "user" ? "ask" : "reply"}`}
          aria-live="polite"
        >
          {turn.role === "assistant" ? (
            <span className="chat-avatar" aria-hidden="true" />
          ) : null}
          <div className="chat-bubble">
            <span className="chat-sr">
              {turn.role === "user" ? "You said: " : "Assistant said: "}
            </span>
            {turn.content}
          </div>
        </div>
      ))}

      {sending ? (
        <div className="chat-turn reply">
          <span className="chat-avatar" aria-hidden="true" />
          <div className="chat-bubble chat-typing" aria-live="off">
            {progress.length > 0 ? (
              // Progress lines can repeat verbatim within one round, so the key
              // is the position plus the text — never the text alone.
              <ul className="chat-progress" aria-live="polite">
                {progress.map((line, index) => (
                  <li key={`${index}-${line}`}>{line}</li>
                ))}
              </ul>
            ) : null}
            {streaming.length > 0 ? (
              <span className="chat-stream">
                {streaming}
                <span aria-hidden="true" className="chat-caret" />
              </span>
            ) : activity.length > 0 ? (
              // Task 17: what the worker is doing RIGHT NOW (model round / tool
              // run). Static text — the reduced-motion-safe pulse is only for
              // the case where nothing else is known yet.
              <span className="chat-working" role="status">
                <span aria-hidden="true" className="chat-pulse" />
                {activity}
              </span>
            ) : (
              // First-token latency: an animated Working… keeps the pane alive.
              <span className="chat-working" role="status">
                <span aria-hidden="true" className="chat-pulse" />
                Working
                <span aria-hidden="true" className="chat-dots">
                  …
                </span>
              </span>
            )}
          </div>
        </div>
      ) : null}

      {!sending && changes.length > 0 ? (
        <ChangesBanner changes={changes} onDismiss={() => onDismissChanges?.()} />
      ) : null}
    </div>
  );
}
