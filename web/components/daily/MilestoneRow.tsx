// One milestone row — mockup markup/classes copied from the approved mockup
// (`#view-daily .ms`: `.tick` toggle, `.ms-info` title + `by … · from …`
// provenance, `.ms-docs` proof chips, `.clip` proof affordance).
//
// `source` renders VERBATIM (provenance, never reworded): React escapes it by
// construction, so even markup-looking context text lands exactly as stored.

"use client";

import type { Milestone } from "../../lib/api-milestones.ts";
import ProofAttach from "./ProofAttach.tsx";

export interface MilestoneRowProps {
  milestone: Milestone;
  onToggle: (id: string) => void;
  onProofAttached: (id: string, filename: string) => void;
}

/**
 * Provenance line for the `.ms-info` span (mockup: `by 12:00 · from
 * acceptance criteria`). Worker `source` values already carry their own
 * "from ..." prefix — it renders VERBATIM, never reworded or re-prefixed.
 */
export function provenanceLine(dueTime: string | null, source: string): string {
  const due = dueTime ? `by ${dueTime} · ` : "";
  return `${due}${source}`;
}

export default function MilestoneRow({
  milestone,
  onToggle,
  onProofAttached,
}: MilestoneRowProps): React.ReactElement {
  return (
    <div className={milestone.done ? "ms done" : "ms"}>
      <button
        className="tick"
        type="button"
        aria-pressed={milestone.done}
        aria-label="Mark milestone"
        onClick={() => onToggle(milestone.id)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M4 12l5 5L20 6" />
        </svg>
      </button>
      <div className="ms-info">
        <b>{milestone.title}</b>
        <span>
          {provenanceLine(milestone.dueTime, milestone.source)}
        </span>
        <div className="ms-docs">
          {milestone.documents.map((document) => (
            <span className="doc-chip" key={document.id}>
              {document.filename}
            </span>
          ))}
        </div>
      </div>
      <ProofAttach
        milestoneId={milestone.id}
        onAttached={(filename) => onProofAttached(milestone.id, filename)}
      />
    </div>
  );
}
