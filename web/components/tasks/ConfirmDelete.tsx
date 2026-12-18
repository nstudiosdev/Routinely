// Delete confirmation — a compact alert dialog. Confirming calls `deleteTask`;
// the list owns the animated removal.
"use client";

import { useRef } from "react";
import { useDialog } from "../../lib/use-dialog.ts";
import type { Task } from "../../lib/api-tasks.ts";

export interface ConfirmDeleteProps {
  task: Task;
  onCancel: () => void;
  onConfirm: (task: Task) => void;
}

export default function ConfirmDelete({
  task,
  onCancel,
  onConfirm,
}: ConfirmDeleteProps): React.ReactElement {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog(dialogRef, onCancel);
  return (
    <div className="modal">
      <div className="scrim" onClick={onCancel}></div>
      <div
        ref={dialogRef}
        className="dialog confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-label="Remove task"
      >
        <div className="dialog-head">
          <h3>Remove task?</h3>
        </div>
        <p className="sub">
          <b>“{task.title}”</b> leaves the list and its routine blocks go with
          it. This cannot be undone.
        </p>
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn danger-solid"
            type="button"
            onClick={() => onConfirm(task)}
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
