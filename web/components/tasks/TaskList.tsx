// Task rows with the mockup's animated removal: the card fades/slides out
// while surviving siblings FLIP-glide into place (transform-only), mirroring
// the mockup's `removeTask` (fade + FLIP, `prefers-reduced-motion` bypass).
"use client";

import TaskCard from "./TaskCard.tsx";
import type { Task } from "../../lib/api-tasks.ts";

export interface TaskListProps {
  tasks: Task[];
  onEdit: (task: Task) => void;
  onRemove: (task: Task) => void;
}

export function animateRemoveCard(taskId: string, done: () => void): void {
  if (typeof document === "undefined" || typeof window === "undefined") {
    done();
    return;
  }
  const card = document.querySelector(`[data-task-id="${CSS.escape(taskId)}"]`);
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!card || !(card instanceof HTMLElement) || reduceMotion) {
    done();
    return;
  }
  const siblings = card.parentElement ? [...card.parentElement.children] : [];
  const followers = siblings
    .slice(siblings.indexOf(card) + 1)
    .map((element) => ({
      element: element as HTMLElement,
      top: (element as HTMLElement).getBoundingClientRect().top,
    }));
  card.style.transition =
    "opacity .25s ease, transform .25s cubic-bezier(.22,.61,.36,1)";
  card.style.opacity = "0";
  card.style.transform = "translateX(-16px)";
  window.setTimeout(() => {
    done();
    // FLIP: surviving siblings glide up (transform-only) after the re-render.
    window.requestAnimationFrame(() => {
      for (const { element, top } of followers) {
        if (!element.isConnected) continue;
        const dy = top - element.getBoundingClientRect().top;
        if (!dy) continue;
        element.style.transition = "none";
        element.style.transform = `translateY(${dy}px)`;
        void element.offsetWidth;
        element.style.transition = "transform .3s cubic-bezier(.22,.61,.36,1)";
        element.style.transform = "";
      }
    });
  }, 250);
}

export default function TaskList({
  tasks,
  onEdit,
  onRemove,
}: TaskListProps): React.ReactElement {
  if (tasks.length === 0) {
    return (
      <div className="task-empty">
        <span className="task-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="3.5" width="16" height="17" rx="3" />
            <path d="M8.5 9h7M8.5 13h7M8.5 17h4" />
          </svg>
        </span>
        <div>
          <b>No tasks yet</b>
          <span>Add a task below and it will show up here, ready to plan.</span>
        </div>
      </div>
    );
  }
  return (
    <ul className="task-list" aria-label="Your tasks">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onEdit={onEdit}
          onRemove={onRemove}
        />
      ))}
    </ul>
  );
}
