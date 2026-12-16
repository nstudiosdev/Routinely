// One milestone row: tick, title, provenance and any documents already
// attached to it.
//
// `source` renders VERBATIM (provenance, never reworded): React escapes it by
// construction, so even markup-looking context text lands exactly as stored.

"use client";

import type { Milestone } from "../../lib/api-milestones.ts";

export interface MilestoneRowProps {
  milestone: Milestone;
  onToggle: (id: string) => void;
}

/**
 * Provenance line for the metadata row (mockup: `by 12:00 · from
 * acceptance criteria`). Worker `source` values already carry their own
 * "from ..." prefix — it renders VERBATIM, never reworded or re-prefixed.
 */
export function provenanceLine(dueTime: string | null, source: string): string {
  const due = dueTime ? `by ${dueTime} · ` : "";
  return `${due}${source}`;
}

/** True when the milestone's due time on its own day is already in the past. */
export function isPastDue(day: string, dueTime: string | null): boolean {
  if (dueTime === null) return false;
  const match = /^(\d{2}):(\d{2})$/.exec(dueTime);
  if (match === null) return false;
  const due = new Date(`${day}T00:00:00`);
  due.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return due.getTime() < Date.now();
}

export default function MilestoneRow({
  milestone,
  onToggle,
}: MilestoneRowProps): React.ReactElement {
  const overdue =
    !milestone.done && isPastDue(milestone.day, milestone.dueTime);
  const documents = milestone.documents ?? [];

  return (
    <div
      className={`daily-row${milestone.done ? " done" : ""}${overdue ? " overdue" : ""}`}
    >
      <button
        className="daily-tick"
        type="button"
        aria-pressed={milestone.done}
        aria-label={
          milestone.done
            ? `Mark ${milestone.title} not done`
            : `Mark ${milestone.title} done`
        }
        onClick={() => onToggle(milestone.id)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
          <path d="M4 12l5 5L20 6" />
        </svg>
      </button>

      <div className="daily-info">
        <b>{milestone.title}</b>
        <div className="daily-meta">
          {milestone.dueTime !== null ? (
            <span className={`daily-due${overdue ? " late" : ""}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5V12l3 2" />
              </svg>
              {milestone.dueTime}
            </span>
          ) : null}
          <span className="daily-source">{milestone.source}</span>
        </div>
        {documents.length > 0 ? (
          <div className="daily-docs">
            {documents.map((document) => (
              <span className="daily-doc" key={document.id} title={document.filename}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z" />
                  <path d="M14 2v5h5" />
                </svg>
                {document.filename}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
