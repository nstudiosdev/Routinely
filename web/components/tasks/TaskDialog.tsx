// Task edit dialog — markup/classes copied from the approved mockup
// (`#editModal`: dialog-head with paperclip, title/type/hours/criteria fields,
// documents chip list, Cancel/Save). The field set mirrors the worker's
// `createBodySchema` (`worker/src/routes/tasks.ts`): only the mockup-shown
// fields render; the rest map to schema defaults (`description: ""`,
// `source: "manual"`).
//
// The submit contract lives in three exported pure helpers so it is testable
// headlessly (no DOM renderer installed — Task 3 precedent):
// `validateDialogTitle`, `buildCreateInput`, `buildUpdatePatch`, plus the
// `submitTaskDialog` orchestrator (validate → create/update → attach buffered
// documents via `addTaskDocument`).

"use client";

import { useRef, useState } from "react";
import {
  addTaskDocument as defaultAddTaskDocument,
  createTask as defaultCreateTask,
  updateTask as defaultUpdateTask,
  type CreateTaskInput,
  type Task,
  type TaskDocument,
  type UpdateTaskPatch,
} from "../../lib/api-tasks.ts";
import { extractDocument, UnsupportedDocumentError } from "../../lib/extract.ts";
import { ACCEPTANCE_MAX, TASK_TITLE_MAX } from "../../lib/limits.ts";

export type DialogTaskType = "obligation" | "hobby";

export interface TaskDialogFields {
  title: string;
  taskType: DialogTaskType;
  /** Hours per week (obligation) or minutes per day (hobby); raw input text. */
  amount: string;
  acceptanceCriteria: string;
}

/** A client-extracted document buffered while the dialog is open. */
export interface DialogDocument {
  filename: string;
  text: string;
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
    acceptanceCriteria:
      fields.acceptanceCriteria.trim().length > 0
        ? fields.acceptanceCriteria.trim()
        : null,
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
    const criteria =
      fields.acceptanceCriteria.trim().length > 0
        ? fields.acceptanceCriteria.trim()
        : null;
    if (criteria !== original.acceptanceCriteria) patch.acceptanceCriteria = criteria;
  }
  return patch;
}

export interface DialogSubmitDeps {
  createTask: (input: CreateTaskInput) => Promise<{ task: Task }>;
  updateTask: (id: string, patch: UpdateTaskPatch) => Promise<{ task: Task }>;
  addTaskDocument: (
    taskId: string,
    input: { filename: string; text: string },
  ) => Promise<unknown>;
}

const REAL_DEPS: DialogSubmitDeps = {
  createTask: defaultCreateTask,
  updateTask: defaultUpdateTask,
  addTaskDocument: defaultAddTaskDocument,
};

export type DialogMode = { kind: "create" } | { kind: "edit"; task: Task };

export async function submitTaskDialog(args: {
  mode: DialogMode;
  fields: TaskDialogFields;
  documents: DialogDocument[];
  deps?: DialogSubmitDeps;
}): Promise<{ task: Task }> {
  const deps = args.deps ?? REAL_DEPS;
  const titleError = validateDialogTitle(args.fields.title);
  if (titleError) throw new Error(titleError);
  let task: Task;
  if (args.mode.kind === "create") {
    ({ task } = await deps.createTask(buildCreateInput(args.fields)));
  } else {
    ({ task } = await deps.updateTask(
      args.mode.task.id,
      buildUpdatePatch(args.mode.task, args.fields),
    ));
  }
  // Paperclip flow: buffered client-extracted texts land via document intake.
  for (const document of args.documents) {
    await deps.addTaskDocument(task.id, {
      filename: document.filename,
      text: document.text,
    });
  }
  return { task };
}

export interface TaskDialogProps {
  mode: DialogMode;
  /** Filenames already stored on the worker (edit mode chip data). */
  existingDocuments?: Pick<TaskDocument, "filename">[];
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
      acceptanceCriteria: task.acceptanceCriteria ?? "",
    };
  }
  return {
    title: "",
    taskType: "obligation",
    amount: String(DEFAULT_HOURS_PER_WEEK),
    acceptanceCriteria: "",
  };
}

export default function TaskDialog({
  mode,
  existingDocuments = [],
  onClose,
  onSaved,
}: TaskDialogProps): React.ReactElement {
  const [fields, setFields] = useState<TaskDialogFields>(() => fieldsFor(mode));
  const [documents, setDocuments] = useState<DialogDocument[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement | null>(null);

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

  async function onAttach(file: File | undefined): Promise<void> {
    if (!file) return;
    try {
      const extracted = await extractDocument(file);
      setDocuments((previous) =>
        previous.some((document) => document.filename === extracted.filename)
          ? previous
          : [...previous, extracted],
      );
      setError(null);
    } catch (unknown) {
      setError(
        unknown instanceof UnsupportedDocumentError
          ? unknown.message
          : "Could not read that file.",
      );
    }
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
      const { task } = await submitTaskDialog({ mode, fields, documents });
      onSaved(task);
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  const chips = [...existingDocuments.map((document) => document.filename)];

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={editingTitle}>
        <div className="dialog-head">
          <h3>{editingTitle}</h3>
          <button
            className="clip"
            type="button"
            aria-label="Attach a document"
            onClick={() => fileInput.current?.click()}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
          </button>
        </div>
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
          <div className="field">
            <label>Type</label>
            <div className="typepick">
              <button
                type="button"
                data-type="ob"
                className={isHobby ? "" : "on"}
                onClick={() => setType("obligation")}
              >
                Obligation
              </button>
              <button
                type="button"
                data-type="ho"
                className={isHobby ? "on" : ""}
                onClick={() => setType("hobby")}
              >
                Hobby
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="fHours">{isHobby ? "Minutes per day" : "Hours per week"}</label>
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
          </div>
          {isHobby ? null : (
            <div className="field">
              <label htmlFor="fCrit">Acceptance criteria</label>
              <input
                id="fCrit"
                type="text"
                maxLength={ACCEPTANCE_MAX}
                placeholder="e.g. 3 problems solved"
                value={fields.acceptanceCriteria}
                onChange={(event) =>
                  setFields((previous) => ({
                    ...previous,
                    acceptanceCriteria: event.target.value,
                  }))
                }
              />
            </div>
          )}
          <div className="field">
            <label>Documents</label>
            <div className="docs">
              {chips.length === 0 && documents.length === 0 ? (
                <span className="docs-empty">No documents yet. Attach a PDF.</span>
              ) : (
                <>
                  {chips.map((filename) => (
                    <span className="doc-chip" key={`stored-${filename}`}>
                      {filename}
                    </span>
                  ))}
                  {documents.map((document) => (
                    <span className="doc-chip" key={`new-${document.filename}`}>
                      {document.filename}
                    </span>
                  ))}
                </>
              )}
            </div>
          </div>
          {error ? (
            <div className="add-err">{error}</div>
          ) : null}
        </div>
        <input
          type="file"
          ref={fileInput}
          accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
          hidden
          onChange={(event) => {
            void onAttach(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
