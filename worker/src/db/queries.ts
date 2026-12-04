import type { Env } from "../env";

// Column lists / row shapes -------------------------------------------------

const TASK_COLUMNS = `id, title, description, type, source, weight,
  est_hours_per_week, est_minutes_per_day, deadline, acceptance_criteria,
  proof_type, verification_mode, created_at`;

interface TaskRow {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  source: TaskSource;
  weight: number | null;
  est_hours_per_week: number;
  est_minutes_per_day: number;
  deadline: string | null;
  acceptance_criteria: string | null;
  proof_type: string | null;
  verification_mode: VerificationMode;
  created_at: string;
}

interface RoutineRow {
  id: string;
  version: number;
  status: RoutineStatus;
  generated_from: string;
}

interface DocFactRow {
  id: string;
  task_id: string;
  r2_key: string;
  filename: string;
  summary: string;
  facts: string;
}

interface DocumentStateRow {
  id: string;
  task_id: string;
  r2_key: string;
  filename: string;
  status: DocumentState;
  error: string | null;
}

interface TaskDocumentRow {
  id: string;
  filename: string;
  status: DocumentState;
  error: string | null;
  summary: string;
}

// Types ----------------------------------------------------------------------

export type TaskType = "obligation" | "hobby";
export type TaskSource = "manual" | "education" | "work";
export type VerificationMode = "full" | "acknowledge";
export type RoutineStatus = "draft" | "active" | "superseded";
/** task_documents lifecycle (Task 7): pending → cached, or failed after 3 attempts. */
export type DocumentState = "pending" | "cached" | "failed";

export interface TaskDraft {
  title: string;
  description: string;
  type: TaskType;
  source: TaskSource;
  weight: number | null;
  estHoursPerWeek: number;
  estMinutesPerDay: number;
  deadline: string | null;
  acceptanceCriteria: string | null;
  proofType: string | null;
  verificationMode: VerificationMode;
}

export interface Task extends TaskDraft {
  id: string;
  createdAt: string;
}

export interface NewRoutine {
  generatedFrom: Record<string, unknown>;
  status?: RoutineStatus;
}

export interface Routine {
  id: string;
  version: number;
  status: RoutineStatus;
  generatedFrom: Record<string, unknown>;
}

export interface DocFact {
  id: string; // documentId (sha256 of taskId + filename)
  taskId: string;
  r2Key: string;
  filename: string;
  summary: string;
  facts: Record<string, unknown>;
}

/** Row identity of a freshly enqueued document (status `pending`). */
export interface PendingDocument {
  id: string;
  taskId: string;
  r2Key: string;
  filename: string;
}

/** Full document row as the consumer sees it. */
export interface DocumentRecord extends PendingDocument {
  status: DocumentState;
  error: string | null;
}

/** Document projection returned by `GET /api/tasks/:id/documents` (chip data). */
export interface TaskDocument {
  documentId: string;
  filename: string;
  status: DocumentState;
  error: string | null;
  summary: string;
}

// Mapping --------------------------------------------------------------------

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    source: row.source,
    weight: row.weight,
    estHoursPerWeek: row.est_hours_per_week,
    estMinutesPerDay: row.est_minutes_per_day,
    deadline: row.deadline,
    acceptanceCriteria: row.acceptance_criteria,
    proofType: row.proof_type,
    verificationMode: row.verification_mode,
    createdAt: row.created_at,
  };
}

function toRoutine(row: RoutineRow): Routine {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    generatedFrom: JSON.parse(row.generated_from) as Record<string, unknown>,
  };
}

// Tasks ----------------------------------------------------------------------

export async function insertTask(env: Env, draft: TaskDraft): Promise<Task> {
  const task: Task = {
    ...draft,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  await env.DB.prepare(
    `INSERT INTO tasks (${TASK_COLUMNS})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      task.id,
      task.title,
      task.description,
      task.type,
      task.source,
      task.weight,
      task.estHoursPerWeek,
      task.estMinutesPerDay,
      task.deadline,
      task.acceptanceCriteria,
      task.proofType,
      task.verificationMode,
      task.createdAt,
    )
    .run();
  return task;
}

export async function listTasks(env: Env): Promise<Task[]> {
  const rows = await env.DB.prepare(
    `SELECT ${TASK_COLUMNS} FROM tasks ORDER BY rowid`,
  ).all<TaskRow>();
  return rows.results.map(toTask);
}

export async function getTask(env: Env, id: string): Promise<Task | null> {
  const row = await env.DB.prepare(
    `SELECT ${TASK_COLUMNS} FROM tasks WHERE id = ?`,
  )
    .bind(id)
    .first<TaskRow>();
  return row ? toTask(row) : null;
}

// Mutable Task fields only — `id` and `createdAt` are immutable, so every key
// here maps to a fixed column name (never interpolated from input).
const TASK_PATCH_COLUMNS: Record<string, string> = {
  title: "title",
  description: "description",
  type: "type",
  source: "source",
  weight: "weight",
  estHoursPerWeek: "est_hours_per_week",
  estMinutesPerDay: "est_minutes_per_day",
  deadline: "deadline",
  acceptanceCriteria: "acceptance_criteria",
  proofType: "proof_type",
  verificationMode: "verification_mode",
};

export async function patchTask(
  env: Env,
  id: string,
  patch: Partial<Task>,
): Promise<Task> {
  const assignments: string[] = [];
  const values: unknown[] = [];
  for (const [field, column] of Object.entries(TASK_PATCH_COLUMNS)) {
    if (field in patch) {
      assignments.push(`${column} = ?`);
      values.push(patch[field as keyof Task]);
    }
  }
  if (assignments.length > 0) {
    await env.DB.prepare(`UPDATE tasks SET ${assignments.join(", ")} WHERE id = ?`)
      .bind(...values, id)
      .run();
  }
  const task = await getTask(env, id);
  if (!task) throw new Error(`patchTask: task ${id} not found`);
  return task;
}

export async function deleteTask(env: Env, id: string): Promise<void> {
  await env.DB.prepare("DELETE FROM tasks WHERE id = ?").bind(id).run();
}

// Routines -------------------------------------------------------------------

export async function insertRoutine(env: Env, r: NewRoutine): Promise<Routine> {
  // Monotonic version: MAX(version) + 1 computed inside the INSERT itself, so
  // two concurrent inserts can never read the same version and hit the UNIQUE
  // constraint (single atomic statement; SQLite serializes writers).
  const id = crypto.randomUUID();
  const status = r.status ?? "draft";
  const generatedFrom = JSON.stringify(r.generatedFrom);
  const next = await env.DB.prepare(
    `INSERT INTO routines (id, version, status, generated_from)
     SELECT ?, COALESCE(MAX(version), 0) + 1, ?, ? FROM routines
     RETURNING version`,
  )
    .bind(id, status, generatedFrom)
    .first<{ version: number }>();
  if (!next) throw new Error("insertRoutine: insert did not return a version");
  return { id, version: next.version, status, generatedFrom: r.generatedFrom };
}

export async function setRoutineStatus(
  env: Env,
  id: string,
  status: RoutineStatus,
): Promise<void> {
  await env.DB.prepare("UPDATE routines SET status = ? WHERE id = ?")
    .bind(status, id)
    .run();
}

// Task documents -------------------------------------------------------------

/**
 * Upserts the summarized facts for a document (Task 2's function, extended by
 * Task 7): the pending row inserted by `POST /api/tasks/:id/documents` is
 * flipped to `cached` with the stored summary + facts; a missing row (facts
 * recorded outside the intake flow) is inserted directly as `cached`.
 */
export async function insertDocumentFact(env: Env, doc: DocFact): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO task_documents
       (id, task_id, r2_key, filename, summary, facts, status, attempts, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'cached', 0, ?)
     ON CONFLICT(id) DO UPDATE SET
       summary = excluded.summary,
       facts = excluded.facts,
       status = 'cached',
       error = NULL`,
  )
    .bind(
      doc.id,
      doc.taskId,
      doc.r2Key,
      doc.filename,
      doc.summary,
      JSON.stringify(doc.facts),
      new Date().toISOString(),
    )
    .run();
}

export async function getDocsForTasks(
  env: Env,
  taskIds: string[],
): Promise<DocFact[]> {
  if (taskIds.length === 0) return [];
  // Placeholder count follows the array length; every value is bound.
  const placeholders = taskIds.map(() => "?").join(", ");
  const rows = await env.DB.prepare(
    `SELECT id, task_id, r2_key, filename, summary, facts FROM task_documents
     WHERE task_id IN (${placeholders}) ORDER BY rowid`,
  )
    .bind(...taskIds)
    .all<DocFactRow>();
  return rows.results.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    r2Key: row.r2_key,
    filename: row.filename,
    summary: row.summary,
    facts: JSON.parse(row.facts) as Record<string, unknown>,
  }));
}

/**
 * Inserts (or resets) the `pending` row for an accepted document. The id is
 * the caller's sha256(taskId + filename), so re-POSTing the same file resets
 * the existing row to pending instead of duplicating it (idempotent retry).
 */
export async function insertPendingDocument(env: Env, doc: PendingDocument): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO task_documents
       (id, task_id, r2_key, filename, summary, facts, status, error, attempts, created_at)
     VALUES (?, ?, ?, ?, '', '{}', 'pending', NULL, 0, ?)
     ON CONFLICT(id) DO UPDATE SET
       r2_key = excluded.r2_key,
       filename = excluded.filename,
       summary = '',
       facts = '{}',
       status = 'pending',
       error = NULL,
       attempts = 0`,
  )
    .bind(doc.id, doc.taskId, doc.r2Key, doc.filename, new Date().toISOString())
    .run();
}

/** Reads one document row by id; `null` when it does not exist (or was deleted). */
export async function getDocument(env: Env, id: string): Promise<DocumentRecord | null> {
  const row = await env.DB.prepare(
    "SELECT id, task_id, r2_key, filename, status, error FROM task_documents WHERE id = ?",
  )
    .bind(id)
    .first<DocumentStateRow>();
  if (row === null) return null;
  return {
    id: row.id,
    taskId: row.task_id,
    r2Key: row.r2_key,
    filename: row.filename,
    status: row.status,
    error: row.error,
  };
}

/**
 * Records one failed delivery attempt (bumps `attempts`, stores the error
 * text) and returns the new attempt count — 0 when the row is not pending
 * anymore (already terminal, or gone), which tells the consumer to ack.
 */
export async function recordDocumentAttempt(
  env: Env,
  id: string,
  error: string,
): Promise<number> {
  const row = await env.DB.prepare(
    `UPDATE task_documents SET attempts = attempts + 1, error = ?
     WHERE id = ? AND status = 'pending'
     RETURNING attempts`,
  )
    .bind(error, id)
    .first<{ attempts: number }>();
  return row?.attempts ?? 0;
}

/** Terminal transition after the 3rd failed delivery attempt. */
export async function markDocumentFailed(env: Env, id: string): Promise<void> {
  await env.DB.prepare(
    "UPDATE task_documents SET status = 'failed' WHERE id = ?",
  )
    .bind(id)
    .run();
}

/** Chip data for `GET /api/tasks/:id/documents`, oldest first. */
export async function listDocumentsForTask(env: Env, taskId: string): Promise<TaskDocument[]> {
  const rows = await env.DB.prepare(
    `SELECT id, filename, status, error, summary FROM task_documents
     WHERE task_id = ? ORDER BY rowid`,
  )
    .bind(taskId)
    .all<TaskDocumentRow>();
  return rows.results.map((row) => ({
    documentId: row.id,
    filename: row.filename,
    status: row.status,
    error: row.error,
    summary: row.summary,
  }));
}

// Replan feedback ------------------------------------------------------------

export async function insertReplanFeedback(
  env: Env,
  f: { blockId: string; reason: string },
): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO replan_feedback (block_id, reason) VALUES (?, ?)",
  )
    .bind(f.blockId, f.reason)
    .run();
}
