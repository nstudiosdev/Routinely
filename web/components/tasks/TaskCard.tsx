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
  return parts.join(" · ");
}

/** "2026-12-21T00:00:00.000" → "Dec 21" (empty when unset). */
export function deadlineLabel(deadline: string | null): string {
  if (!deadline) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline);
  if (match === null) return deadline;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[Number(match[2]) - 1]} ${Number(match[3])}`;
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
        <b title={task.title}>{task.title}</b>
        <div className="facts">{factsFor(task)}</div>
        {latestDocument ? <span className="pdf-chip">{latestDocument}</span> : null}
      </div>
      <span className="meta mono">{deadlineLabel(task.deadline)}</span>
      <button className="edit" aria-label={`Edit ${task.title}`} onClick={() => onEdit(task)}>
        Edit
      </button>
      <button className="x" aria-label={`Remove ${task.title}`} onClick={() => onRemove(task)}>
        Remove
      </button>
    </div>
  );
}
