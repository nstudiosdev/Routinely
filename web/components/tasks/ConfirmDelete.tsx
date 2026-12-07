// Delete confirmation — a small modal reusing the dialog classes. Confirming
// calls `deleteTask`; the list owns the mockup's animated removal.
"use client";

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
  return (
    <div className="modal">
      <div className="scrim" onClick={onCancel}></div>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label="Remove task">
        <div className="dialog-head">
          <h3>Remove task?</h3>
        </div>
        <p className="note" style={{ marginTop: 0 }}>
          “{task.title}” leaves the list and its routine blocks go with it. This
          cannot be undone.
        </p>
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn primary"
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
