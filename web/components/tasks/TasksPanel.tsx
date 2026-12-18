// Tasks panel — the Tasks modal's body.
//
// It owns quick-add, the task list, the edit dialog, animated delete, and the
// "tasks changed -> refresh the grid" hook.

"use client";

import { useEffect, useState } from "react";
import { deleteTask, listTasks, type Task } from "../../lib/api-tasks.ts";
import TaskList, { animateRemoveCard } from "./TaskList.tsx";
import QuickAdd from "./QuickAdd.tsx";
import TaskDialog, { type DialogMode } from "./TaskDialog.tsx";
import ConfirmDelete from "./ConfirmDelete.tsx";
import { useRoutineRefresh } from "../routine/RefreshProvider.tsx";

function TaskSkeleton(): React.ReactElement {
  return (
    <>
      <span className="sr-only" role="status">
        Loading tasks…
      </span>
      <div className="task-skel-list" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div className="task-skel" key={index}>
            <div className="task-skel-est">
              <span className="skel skel-line" style={{ width: 34 }} />
              <span className="skel skel-line thin" style={{ width: 46 }} />
            </div>
            <div className="task-skel-lines">
              <span className="skel skel-line" style={{ width: index === 1 ? "52%" : "64%" }} />
              <span className="skel skel-line thin" style={{ width: index === 0 ? "34%" : "42%" }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export default function TasksPanel({ weekStart }: { weekStart?: string }): React.ReactElement {
  const { refresh } = useRoutineRefresh();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Task | null>(null);

  // Initial load runs once on mount; every setState below lands after an
  // await (subscription-style), never synchronously in the effect body.
  useEffect(() => {
    let active = true;
    async function load(): Promise<void> {
      try {
        const { tasks: fetched } = await listTasks();
        if (!active) return;
        setTasks(fetched);
      } catch (unknown) {
        if (!active) return;
        setError(unknown instanceof Error ? unknown.message : "Could not load tasks.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function openEdit(task: Task): void {
    setDialog({ kind: "edit", task });
  }

  function onSaved(task: Task): void {
    setDialog(null);
    setTasks((previous) =>
      previous.some((existing) => existing.id === task.id)
        ? previous.map((existing) => (existing.id === task.id ? task : existing))
        : [task, ...previous],
    );
    // Block labels/types come from tasks — refresh the grid without a reload.
    refresh();
  }

  async function confirmRemove(task: Task): Promise<void> {
    setConfirmTarget(null);
    try {
      await deleteTask(task.id);
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Could not remove the task.");
      return;
    }
    animateRemoveCard(task.id, () =>
      setTasks((previous) => previous.filter((existing) => existing.id !== task.id)),
    );
    refresh();
  }

  return (
    <div className="tasks-panel">
      {error ? <div className="add-err" role="alert">{error}</div> : null}
      {loading ? (
        <TaskSkeleton />
      ) : (
        <TaskList
          tasks={tasks}
          onEdit={openEdit}
          onRemove={(task) => setConfirmTarget(task)}
        />
      )}
      <QuickAdd
        weekStart={weekStart}
        onAdded={(task) => {
          setTasks((previous) => [task, ...previous]);
          refresh();
        }}
      />
      {dialog ? (
        <TaskDialog
          key={dialog.kind === "edit" ? dialog.task.id : "create"}
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      ) : null}
      {confirmTarget ? (
        <ConfirmDelete
          task={confirmTarget}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={(task) => void confirmRemove(task)}
        />
      ) : null}
    </div>
  );
}
