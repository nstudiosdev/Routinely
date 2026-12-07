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
    <div role="status" className="chat-changes">
      <ul>
        {changes.map((change, index) => (
          <li key={`${change.tool}-${index}`}>{change.summary}</li>
        ))}
      </ul>
      <button type="button" onClick={onDismiss} aria-label="Dismiss changes">
        Dismiss
      </button>
    </div>
  );
}
