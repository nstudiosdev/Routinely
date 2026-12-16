// Chat composer: draft input + send. Disabled while a server call is in
// flight (typing state); re-enabled after every settle, including 429.
//
// The draft is controlled by `ChatPane` so the example requests in the empty
// state can fill it. It grows with the text, Enter sends, Shift+Enter breaks a
// line, and the box carries its own attachment slot.

"use client";

import { useEffect, useRef } from "react";
import { CHAT_MESSAGE_MAX } from "../../lib/limits.ts";

export default function Composer({
  value,
  onChange,
  sending,
  onSend,
  attachments,
  focusSignal,
}: {
  value: string;
  onChange: (draft: string) => void;
  sending: boolean;
  onSend: (message: string) => void;
  /** Attachment controls rendered inside the composer card. */
  attachments?: React.ReactNode;
  /** Bump to move focus into the field (picking an example request does). */
  focusSignal?: number;
}): React.ReactElement {
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const full = value.length > CHAT_MESSAGE_MAX - 800;

  // Grow with the text up to the CSS cap; reset to one row when emptied.
  useEffect(() => {
    const field = fieldRef.current;
    if (field === null) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [value]);

  useEffect(() => {
    if (focusSignal === undefined) return;
    const field = fieldRef.current;
    if (field === null) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [focusSignal]);

  function submit(): void {
    const message = value.trim();
    if (message.length === 0 || sending) return;
    onSend(message);
  }

  return (
    <div className="composer">
      <div className="composer-box">
        {attachments}
        <textarea
          ref={fieldRef}
          rows={1}
          placeholder="Ask for a change…"
          aria-label="Message the assistant"
          maxLength={CHAT_MESSAGE_MAX}
          value={value}
          disabled={sending}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey) return;
            // Enter during IME composition commits the candidate, not the turn.
            if (event.nativeEvent.isComposing) return;
            event.preventDefault();
            submit();
          }}
        />
        <div className="composer-bar">
          <span className="composer-hint">
            {full
              ? `${value.length.toLocaleString()} / ${CHAT_MESSAGE_MAX.toLocaleString()}`
              : "Enter to send · Shift + Enter for a new line"}
          </span>
          <button
            type="button"
            className="send"
            aria-label="Send"
            disabled={sending || value.trim().length === 0}
            onClick={submit}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 19V5M5 12l7-7 7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
