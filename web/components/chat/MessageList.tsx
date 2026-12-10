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
    <div className="log" role="log" aria-label="Assistant conversation">
      {transcript.length === 0 && !sending ? (
        <p className="chat-hint">Ask the assistant to move blocks, tick milestones, or reshape the week.</p>
      ) : null}
      {transcript.map((turn) => (
        <div key={turn.id} className={`chat-msg chat-msg-${turn.role}`}>
          {turn.content}
        </div>
      ))}
      {sending ? (
        <div
          className="chat-msg chat-msg-assistant chat-typing"
          aria-live="polite"
          aria-label="Assistant is working"
        >
          {progress.length > 0 ? (
            <ul
              className="chat-progress"
              style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              {progress.map((line) => (
                <li key={line} style={{ fontSize: 12, opacity: 0.75 }}>
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
          {streaming.length > 0 ? (
            <span className="chat-stream">
              {streaming}
              <span aria-hidden="true" className="chat-caret" style={{ opacity: 0.6 }}>
                ▍
              </span>
            </span>
          ) : (
            // First-token latency: an animated Working… keeps the pane alive
            // (viewFade is the shell's existing global keyframe).
            <span
              className="chat-working"
              role="status"
              style={{ display: "inline-flex", alignItems: "baseline", gap: 2, fontSize: 13 }}
            >
              Working
              <span
                aria-hidden="true"
                style={{ animation: "viewFade 1.1s ease-in-out infinite alternate" }}
              >
                …
              </span>
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
