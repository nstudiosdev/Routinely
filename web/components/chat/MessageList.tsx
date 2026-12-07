// Chat transcript: full UI history plus typing state (server calls run
// 5–75 s, so the pane shows a typing row instead of a frozen log).

"use client";

import type { ChatMessage } from "./ChatPane.tsx";

export default function MessageList({
  transcript,
  sending,
}: {
  transcript: ChatMessage[];
  sending: boolean;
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
        <div className="chat-msg chat-msg-assistant chat-typing" aria-label="Assistant is typing">
          <span className="dot"></span>
          <span className="dot"></span>
          <span className="dot"></span>
        </div>
      ) : null}
    </div>
  );
}
