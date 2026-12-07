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
    <div
      role="status"
      className="note"
      style={{
        margin: "0 14px 8px",
        padding: "10px 12px",
        border: "1.5px solid var(--border-soft)",
        borderRadius: "var(--radius)",
        background: "var(--card)",
        display: "flex",
        gap: 10,
        alignItems: "flex-start",
      }}
    >
      <ul style={{ margin: 0, paddingLeft: 18, flex: 1 }}>
        {changes.map((change, index) => (
          <li key={`${change.tool}-${index}`}>{change.summary}</li>
        ))}
      </ul>
      <button
        className="btn ghost small"
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss changes"
      >
        Dismiss
      </button>
    </div>
  );
}
