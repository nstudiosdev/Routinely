// One task row — mockup `.task` grid: type badge, info (title + facts +
// latest-document chip), meta, edit and remove buttons.
"use client";

import type { Task } from "../../lib/api-tasks.ts";

export function factsFor(task: Task): string {
  if (task.type === "hobby") {
    // Hobbies are normally minutes/day, but a chat-created or legacy row may
    // only carry hours/week — never show a misleading "0 min/day".
    if (task.estMinutesPerDay > 0) return `${task.estMinutesPerDay} min/day`;
    if (task.estHoursPerWeek > 0) return `${task.estHoursPerWeek} h/week`;
    return "no time estimate yet";
  }
  const parts = [`${task.estHoursPerWeek} h/week`];
  if (task.acceptanceCriteria) parts.push(`acceptance: ${task.acceptanceCriteria}`);
  if (task.deadline) parts.push(`due ${task.deadline}`);
  return parts.join(" · ");
}

export interface TaskCardProps {
  task: Task;
  /** Latest attached filename (document chip), if any. */
  latestDocument?: string;
  onEdit: (task: Task) => void;
  onRemove: (task: Task) => void;
}

export default function TaskCard({
  task,
  latestDocument,
  onEdit,
  onRemove,
}: TaskCardProps): React.ReactElement {
  const isHobby = task.type === "hobby";
  return (
    <div className="task" data-task-id={task.id}>
      <span className={isHobby ? "type ho" : "type ob"}>
        {isHobby ? "HOBBY" : "OBLIGATION"}
      </span>
      <div className="info">
        <b>{task.title}</b>
        <div className="facts">{factsFor(task)}</div>
        {latestDocument ? <span className="pdf-chip">{latestDocument}</span> : null}
      </div>
      <span className="meta">{task.deadline ?? ""}</span>
      <button className="edit" aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>
      <button className="x" aria-label={`Remove ${task.title}`} onClick={() => onRemove(task)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}
