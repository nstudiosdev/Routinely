// Tasks popup: opened from the routine week bar.
//
// Holds the whole task surface (list, quick-add, edit dialog with documents,
// delete confirmation) in one modal, replacing the removed /tasks route.

"use client";

import { useEffect } from "react";
import TasksPanel from "./TasksPanel.tsx";

export interface TasksModalProps {
  onClose: () => void;
  /** The board week the modal was opened from (for new scheduled blocks). */
  weekStart?: string;
}

export default function TasksModal({ onClose, weekStart }: TasksModalProps): React.ReactElement {
  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div
        className="dialog wide"
        role="dialog"
        aria-modal="true"
        aria-label="Tasks"
      >
        <div className="dialog-head">
          <h3>Tasks</h3>
          <button className="btn ghost small" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="tasks-modal-body">
          <TasksPanel weekStart={weekStart} />
        </div>
      </div>
    </div>
  );
}
