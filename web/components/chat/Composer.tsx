// Chat composer: draft input + send. Disabled while a server call is in
// flight (typing state); re-enabled after every settle, including 429.

"use client";

import { useState } from "react";

export default function Composer({
  sending,
  onSend,
}: {
  sending: boolean;
  onSend: (message: string) => void;
}): React.ReactElement {
  const [draft, setDraft] = useState("");

  function submit(): void {
    const message = draft.trim();
    if (message.length === 0 || sending) return;
    setDraft("");
    onSend(message);
  }

  return (
    <div className="composer">
      <input
        placeholder="Send a command or ask…"
        aria-label="Message the assistant"
        value={draft}
        disabled={sending}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
        }}
      />
      <button
        type="button"
        className="send"
        aria-label="Send"
        disabled={sending || draft.trim().length === 0}
        onClick={submit}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
        </svg>
      </button>
    </div>
  );
}
