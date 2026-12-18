// Midnight rollover prompt.
//
// When a day ends, its unsubmitted blocks are offered a move to the new day.
// Approving changes each block's weekday to the new day (the worker re-places
// it around occupied slots); declining leaves the template untouched.

"use client";

import { useRef } from "react";
import { useDialog } from "../../lib/use-dialog.ts";
import { dateLabel } from "../../lib/completion.ts";

export interface RolloverDialogProps {
  fromISO: string;
  toISO: string;
  count: number;
  pending: boolean;
  error: string | null;
  onMove: () => void;
  onDecline: () => void;
}

export default function RolloverDialog({
  fromISO,
  toISO,
  count,
  pending,
  error,
  onMove,
  onDecline,
}: RolloverDialogProps): React.ReactElement {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog(dialogRef, () => {
    if (!pending) onDecline();
  });
  return (
    <div className="modal">
      <div className="scrim" onClick={onDecline}></div>
      <div
        ref={dialogRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Move unfinished tasks"
      >
        <div className="dialog-head">
          <h3>Move unfinished tasks?</h3>
        </div>

        <p className="sub">
          {count} unfinished task{count === 1 ? "" : "s"} on{" "}
          <b>{dateLabel(fromISO)}</b>. Move {count === 1 ? "it" : "them"} to{" "}
          <b>{dateLabel(toISO)}</b>?
        </p>

        {error !== null ? (
          <p role="alert" className="add-err">
            {error}
          </p>
        ) : null}

        <div className="modal-actions">
          <button
            className="btn ghost"
            type="button"
            disabled={pending}
            onClick={onDecline}
          >
            Leave them
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={pending}
            onClick={onMove}
          >
            {pending ? "Moving…" : `Move to ${dateLabel(toISO)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
