// Tasks popup: opened from the routine week bar.
//
// Holds the whole task surface (list, quick-add, edit dialog, delete
// confirmation) in one modal, replacing the removed /tasks route.

"use client";

import { useRef } from "react";
import { useDialog } from "../../lib/use-dialog.ts";
import TasksPanel from "./TasksPanel.tsx";

export interface TasksModalProps {
  onClose: () => void;
  /** The board week the modal was opened from (for new scheduled blocks). */
  weekStart?: string;
}

export default function TasksModal({ onClose, weekStart }: TasksModalProps): React.ReactElement {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog(dialogRef, onClose);

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div
        ref={dialogRef}
        className="dialog wide tasks-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Tasks"
      >
        <div className="dialog-head tasks-head">
          <div className="tasks-heading">
            <h3>Tasks</h3>
            <p className="sub">The work your routine plans around.</p>
          </div>
          <button
            className="modal-x"
            type="button"
            aria-label="Close tasks"
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="tasks-modal-body">
          <TasksPanel weekStart={weekStart} />
        </div>
      </div>
    </div>
  );
}
