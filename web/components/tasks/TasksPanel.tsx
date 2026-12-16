// Tasks panel — the Tasks screen's body, reused on the routine tab.
//
// It owns the task list, quick-add, edit dialog (with the paperclip document
// flow), animated delete, and the "tasks changed -> refresh the grid" hook.
// The standalone /tasks route was removed once this panel lived here.

"use client";

import { useEffect, useState } from "react";
import {
  deleteTask,
  listTaskDocuments,
  listTasks,
  type Task,
  type TaskDocument,
} from "../../lib/api-tasks.ts";
import TaskList, { animateRemoveCard } from "./TaskList.tsx";
import QuickAdd from "./QuickAdd.tsx";
import TaskDialog, { type DialogMode } from "./TaskDialog.tsx";
import ConfirmDelete from "./ConfirmDelete.tsx";
import { useRoutineRefresh } from "../routine/RefreshProvider.tsx";

export default function TasksPanel({ weekStart }: { weekStart?: string }): React.ReactElement {
  const { refresh } = useRoutineRefresh();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [latestDocuments, setLatestDocuments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [dialogDocs, setDialogDocs] = useState<TaskDocument[]>([]);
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
        // Chip data, best-effort: a documents failure must not blank the list.
        const entries = await Promise.all(
          fetched.map(async (task) => {
            try {
              const { documents } = await listTaskDocuments(task.id);
              const latest = documents[documents.length - 1]?.filename;
              return [task.id, latest] as const;
            } catch {
              return [task.id, undefined] as const;
            }
          }),
        );
        if (!active) return;
        const latest: Record<string, string> = {};
        for (const [id, filename] of entries) {
          if (filename) latest[id] = filename;
        }
        setLatestDocuments(latest);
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
    setDialogDocs([]);
    setDialog({ kind: "edit", task });
    // Pre-fill the dialog's stored-document chips; failure keeps them empty.
    listTaskDocuments(task.id).then(
      ({ documents }) => setDialogDocs(documents),
      () => setDialogDocs([]),
    );
  }

  function onSaved(task: Task): void {
    setDialog(null);
    setDialogDocs([]);
    setTasks((previous) =>
      previous.some((existing) => existing.id === task.id)
        ? previous.map((existing) => (existing.id === task.id ? task : existing))
        : [task, ...previous],
    );
    // Block labels/types come from tasks — refresh the grid without a reload.
    refresh();
    listTaskDocuments(task.id).then(
      ({ documents }) => {
        const latest = documents[documents.length - 1]?.filename;
        setLatestDocuments((previous) => {
          if (!latest) return previous;
          return { ...previous, [task.id]: latest };
        });
      },
      () => {},
    );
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
    <div>
      {loading ? <p className="note">Loading tasks…</p> : null}
      {error ? <div className="add-err">{error}</div> : null}
      {!loading ? (
        <TaskList
          tasks={tasks}
          latestDocuments={latestDocuments}
          onEdit={openEdit}
          onRemove={(task) => setConfirmTarget(task)}
        />
      ) : null}
      <QuickAdd
        weekStart={weekStart}
        onAdded={(task) => {
          setTasks((previous) => [task, ...previous]);
          refresh();
        }}
      />
      <p className="note">
        Attach documents in the edit dialog. PDF text is extracted in your browser
        before it reaches the server.
      </p>
      {dialog ? (
        <TaskDialog
          key={dialog.kind === "edit" ? dialog.task.id : "create"}
          mode={dialog}
          existingDocuments={dialogDocs}
          onClose={() => {
            setDialog(null);
            setDialogDocs([]);
          }}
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
