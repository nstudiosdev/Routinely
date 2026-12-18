// Task edit dialog — title, type and hours fields plus Cancel/Save. The
// field set mirrors the worker's `createBodySchema`
// (`worker/src/routes/tasks.ts`): only the dialog-shown fields render; the
// rest map to schema defaults (`description: ""`, `source: "manual"`).
//
// The submit contract lives in three exported pure helpers so it is testable
// headlessly (no DOM renderer installed — Task 3 precedent):
// `validateDialogTitle`, `buildCreateInput`, `buildUpdatePatch`, plus the
// `submitTaskDialog` orchestrator (validate → create/update).

"use client";

import { useRef, useState } from "react";
import { useDialog } from "../../lib/use-dialog.ts";
import {
  createTask as defaultCreateTask,
  updateTask as defaultUpdateTask,
  type CreateTaskInput,
  type Task,
  type UpdateTaskPatch,
} from "../../lib/api-tasks.ts";
import { TASK_TITLE_MAX } from "../../lib/limits.ts";

export type DialogTaskType = "obligation" | "hobby";

export interface TaskDialogFields {
  title: string;
  taskType: DialogTaskType;
  /** Hours per week (obligation) or minutes per day (hobby); raw input text. */
  amount: string;
}

export const TITLE_REQUIRED_ERROR = "Enter a task title.";

const DEFAULT_HOURS_PER_WEEK = 4;
const DEFAULT_MINUTES_PER_DAY = 30;

function parseAmount(raw: string, fallback: number, max: number): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return fallback;
  if (parsed < 1) return 1;
  if (parsed > max) return max;
  return parsed;
}

export function validateDialogTitle(title: string): string | null {
  return title.trim().length === 0 ? TITLE_REQUIRED_ERROR : null;
}

/** Create body: mockup fields + schema defaults for the unrendered rest. */
export function buildCreateInput(fields: TaskDialogFields): CreateTaskInput {
  const title = fields.title.trim();
  if (fields.taskType === "hobby") {
    return {
      title,
      description: "",
      type: "hobby",
      source: "manual",
      estMinutesPerDay: parseAmount(fields.amount, DEFAULT_MINUTES_PER_DAY, 180),
    };
  }
  return {
    title,
    description: "",
    type: "obligation",
    source: "manual",
    estHoursPerWeek: parseAmount(fields.amount, DEFAULT_HOURS_PER_WEEK, 80),
  };
}

/** Edit patch: only the fields that differ from the stored task. */
export function buildUpdatePatch(
  original: Task,
  fields: TaskDialogFields,
): UpdateTaskPatch {
  const patch: UpdateTaskPatch = {};
  const title = fields.title.trim();
  if (title !== original.title) patch.title = title;
  if (fields.taskType !== original.type) patch.type = fields.taskType;
  if (fields.taskType === "hobby") {
    const minutes = parseAmount(fields.amount, DEFAULT_MINUTES_PER_DAY, 180);
    if (minutes !== original.estMinutesPerDay) patch.estMinutesPerDay = minutes;
  } else {
    const hours = parseAmount(fields.amount, DEFAULT_HOURS_PER_WEEK, 80);
    if (hours !== original.estHoursPerWeek) patch.estHoursPerWeek = hours;
  }
  return patch;
}

export interface DialogSubmitDeps {
  createTask: (input: CreateTaskInput) => Promise<{ task: Task }>;
  updateTask: (id: string, patch: UpdateTaskPatch) => Promise<{ task: Task }>;
}

const REAL_DEPS: DialogSubmitDeps = {
  createTask: defaultCreateTask,
  updateTask: defaultUpdateTask,
};

export type DialogMode = { kind: "create" } | { kind: "edit"; task: Task };

export async function submitTaskDialog(args: {
  mode: DialogMode;
  fields: TaskDialogFields;
  deps?: DialogSubmitDeps;
}): Promise<{ task: Task }> {
  const deps = args.deps ?? REAL_DEPS;
  const titleError = validateDialogTitle(args.fields.title);
  if (titleError) throw new Error(titleError);
  if (args.mode.kind === "create") {
    const { task } = await deps.createTask(buildCreateInput(args.fields));
    return { task };
  }
  const { task } = await deps.updateTask(
    args.mode.task.id,
    buildUpdatePatch(args.mode.task, args.fields),
  );
  return { task };
}

export interface TaskDialogProps {
  mode: DialogMode;
  onClose: () => void;
  onSaved: (task: Task) => void;
}

function fieldsFor(mode: DialogMode): TaskDialogFields {
  if (mode.kind === "edit") {
    const task = mode.task;
    return {
      title: task.title,
      taskType: task.type,
      amount: String(
        task.type === "hobby" ? task.estMinutesPerDay : task.estHoursPerWeek,
      ),
    };
  }
  return {
    title: "",
    taskType: "obligation",
    amount: String(DEFAULT_HOURS_PER_WEEK),
  };
}

export default function TaskDialog({
  mode,
  onClose,
  onSaved,
}: TaskDialogProps): React.ReactElement {
  const [fields, setFields] = useState<TaskDialogFields>(() => fieldsFor(mode));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog(dialogRef, () => {
    if (!saving) onClose();
  });

  const isHobby = fields.taskType === "hobby";
  const editingTitle = mode.kind === "edit" ? "Edit task" : "Add task";

  function setType(taskType: DialogTaskType): void {
    setFields((previous) => ({
      ...previous,
      taskType,
      amount: String(
        taskType === "hobby" ? DEFAULT_MINUTES_PER_DAY : DEFAULT_HOURS_PER_WEEK,
      ),
    }));
  }

  async function onSave(): Promise<void> {
    const titleError = validateDialogTitle(fields.title);
    if (titleError) {
      setError(titleError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { task } = await submitTaskDialog({ mode, fields });
      onSaved(task);
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div
        ref={dialogRef}
        className="dialog task-form-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={editingTitle}
      >
        <div className="dialog-head">
          <h3>{editingTitle}</h3>
          <button
            className="modal-x"
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <form
          className="task-form"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave();
          }}
        >
          <div className="fields">
            <div className="field">
              <label htmlFor="fTitle">Title</label>
              <input
                id="fTitle"
                type="text"
                maxLength={TASK_TITLE_MAX}
                value={fields.title}
                onChange={(event) =>
                  setFields((previous) => ({ ...previous, title: event.target.value }))
                }
              />
            </div>
            <fieldset className="choice-set">
              <legend>Type</legend>
              <div className="kind-choices">
                <button
                  type="button"
                  className="kind-choice"
                  aria-pressed={!isHobby}
                  onClick={() => setType("obligation")}
                >
                  <span className="kind-choice-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3.5" y="7" width="17" height="13" rx="3" />
                      <path d="M9 7V5.5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2V7M3.5 12.5h17" />
                    </svg>
                  </span>
                  <span className="kind-choice-text">
                    <b>Obligation</b>
                    <span>Has a weekly time target.</span>
                  </span>
                  <span className="kind-choice-mark" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="kind-choice"
                  aria-pressed={isHobby}
                  onClick={() => setType("hobby")}
                >
                  <span className="kind-choice-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M18 6l-1.6 1.6M7.6 16.4 6 18" />
                      <circle cx="12" cy="12" r="3.2" />
                    </svg>
                  </span>
                  <span className="kind-choice-text">
                    <b>Hobby</b>
                    <span>Tracked in minutes per day.</span>
                  </span>
                  <span className="kind-choice-mark" aria-hidden="true" />
                </button>
              </div>
            </fieldset>
            <div className="field">
              <label htmlFor="fHours">{isHobby ? "Minutes per day" : "Hours per week"}</label>
              <div className="input-unit">
                <input
                  id="fHours"
                  type="number"
                  min={1}
                  max={isHobby ? 180 : 80}
                  value={fields.amount}
                  onChange={(event) =>
                    setFields((previous) => ({ ...previous, amount: event.target.value }))
                  }
                />
                <span aria-hidden="true">{isHobby ? "min/day" : "h/week"}</span>
              </div>
            </div>
            {error ? (
              <div className="add-err" role="alert">{error}</div>
            ) : null}
          </div>
          <div className="modal-actions">
            <button className="btn ghost" type="button" disabled={saving} onClick={onClose}>
              Cancel
            </button>
            <button className="btn primary" type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
