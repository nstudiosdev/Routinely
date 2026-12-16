// Banner listing the tool `changes[].summary` lines from the last chat
// round — what the assistant changed on the user's behalf.

"use client";

import type { ChatChange } from "../../lib/api-chat.ts";

export default function ChangesBanner({
  changes,
  onDismiss,
}: {
  changes: ChatChange[];
  onDismiss: () => void;
}): React.ReactElement | null {
  if (changes.length === 0) return null;
  return (
    <div role="status" className="chat-applied">
      <div className="chat-applied-head">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <b>
          {changes.length === 1 ? "1 change applied" : `${changes.length} changes applied`}
        </b>
        <button
          className="chat-dismiss"
          type="button"
          aria-label="Dismiss changes"
          onClick={onDismiss}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <ul>
        {changes.map((change, index) => (
          <li key={`${change.tool}-${index}`}>{change.summary}</li>
        ))}
      </ul>
    </div>
  );
}
