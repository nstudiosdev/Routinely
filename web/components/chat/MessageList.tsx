// Chat transcript: full UI history plus the live streaming bubble (server
// calls run 5–75 s, so the pane shows progress instead of a frozen log).
//
// While a round runs, `streaming` carries the transient delta text, `progress`
// the compact tool lines ("✓ moved block to Monday 21:00") and `activity` the
// latest Task 16 frame ("Calling the assistant… (round 2)" / "Running
// generate_routine…"). All three are display-only: the controller clears them
// when `done.reply` (or an error) arrives, so a `needs_questions` round whose
// `tool_start` never gets a completion frame cannot leave a stuck line.

"use client";

import type { ChatMessage } from "./ChatPane.tsx";

export default function MessageList({
  transcript,
  sending,
  streaming = "",
  activity = "",
  progress = [],
}: {
  transcript: ChatMessage[];
  sending: boolean;
  /** TRANSIENT streamed text for the in-flight round (already sanitized). */
  streaming?: string;
  /** TRANSIENT latest activity frame, shown instead of the bare pulse. */
  activity?: string;
  /** Compact progress lines from tools executed so far. */
  progress?: string[];
}): React.ReactElement {
  return (
    // The container is NOT the announcing live region: streamed tokens arrive
    // many times per second, so politeness belongs to the committed rows
    // below (one announcement per finished turn) and the in-flight bubble
    // opts out entirely.
    <div className="log" role="log" aria-label="Assistant conversation" aria-live="off">
      {transcript.length === 0 && !sending ? (
        <p className="chat-hint">Ask the assistant to move blocks, tick milestones, or reshape the week.</p>
      ) : null}
      {transcript.map((turn) => (
        <div key={turn.id} className={`chat-msg ${turn.role}`} aria-live="polite">
          {turn.content}
        </div>
      ))}
      {sending ? (
        <div className="chat-msg assistant chat-typing" aria-live="off">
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
              <span aria-hidden="true" className="chat-caret">
                ▍
              </span>
            </span>
          ) : activity.length > 0 ? (
            // Task 17: what the worker is doing RIGHT NOW (model round / tool
            // run). Static text — the reduced-motion-safe pulse is only for
            // the case where nothing else is known yet.
            <span className="chat-working" role="status">
              {activity}
            </span>
          ) : (
            // First-token latency: an animated Working… keeps the pane alive
            // (viewFade is the shell's existing global keyframe).
            <span className="chat-working" role="status">
              Working
              <span aria-hidden="true" className="chat-dots">
                …
              </span>
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
