// Chat transcript: full UI history plus the live streaming bubble (server
// calls run 5–75 s, so the pane shows progress instead of a frozen log).
//
// While a round runs, `streaming` carries the transient delta text and
// `progress` the compact tool lines ("✓ moved block to Monday 21:00"). Both
// are display-only: the controller clears them when `done.reply` arrives.

"use client";

import type { ChatMessage } from "./ChatPane.tsx";

export default function MessageList({
  transcript,
  sending,
  streaming = "",
  progress = [],
}: {
  transcript: ChatMessage[];
  sending: boolean;
  /** TRANSIENT streamed text for the in-flight round (already sanitized). */
  streaming?: string;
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
