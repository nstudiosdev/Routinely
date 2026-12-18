// One task row — a ledger line: estimate column, title + facts, row actions.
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
  return `${task.estHoursPerWeek} h/week`;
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
  onEdit: (task: Task) => void;
  onRemove: (task: Task) => void;
}

interface Estimate {
  value: string;
  unit: string;
}

function estimateFor(task: Task): Estimate {
  if (task.type === "hobby") {
    if (task.estMinutesPerDay > 0) {
      return { value: `${task.estMinutesPerDay} min`, unit: "per day" };
    }
    if (task.estHoursPerWeek > 0) {
      return { value: `${task.estHoursPerWeek} h`, unit: "per week" };
    }
    return { value: "—", unit: "estimate" };
  }
  return { value: `${task.estHoursPerWeek} h`, unit: "per week" };
}

export default function TaskCard({
  task,
  onEdit,
  onRemove,
}: TaskCardProps): React.ReactElement {
  const isHobby = task.type === "hobby";
  const due = task.deadline !== null ? deadlineLabel(task.deadline) : null;
  const estimate = estimateFor(task);

  return (
    <li className={`task${isHobby ? " is-hobby" : ""}`} data-task-id={task.id}>
      <div className="task-est">
        <b>{estimate.value}</b>
        <span>{estimate.unit}</span>
      </div>
      <div className="info">
        <b title={task.title}>{task.title}</b>
        <div className="task-meta">
          <span className="task-kind">{isHobby ? "Hobby" : "Obligation"}</span>
          {due !== null ? (
            <>
              <span className="task-sep" aria-hidden="true">·</span>
              <span className="task-due">Due {due}</span>
            </>
          ) : null}
        </div>
      </div>
      <div className="task-actions">
        <button
          className="edit"
          type="button"
          aria-label={`Edit ${task.title}`}
          onClick={() => onEdit(task)}
        >
          Edit
        </button>
        <button
          className="remove"
          type="button"
          aria-label={`Remove ${task.title}`}
          onClick={() => onRemove(task)}
        >
          Remove
        </button>
      </div>
    </li>
  );
}
