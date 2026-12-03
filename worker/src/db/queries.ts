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
  task_id: string;
  r2_key: string;
  summary: string;
  facts: string;
}

// Types ----------------------------------------------------------------------

export type TaskType = "obligation" | "hobby";
export type TaskSource = "manual" | "education" | "work";
export type VerificationMode = "full" | "acknowledge";
export type RoutineStatus = "draft" | "active" | "superseded";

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
  taskId: string;
  r2Key: string;
  summary: string;
  facts: Record<string, unknown>;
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

export async function insertDocumentFact(env: Env, doc: DocFact): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO task_documents (task_id, r2_key, summary, facts) VALUES (?, ?, ?, ?)",
  )
    .bind(doc.taskId, doc.r2Key, doc.summary, JSON.stringify(doc.facts))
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
    `SELECT task_id, r2_key, summary, facts FROM task_documents
     WHERE task_id IN (${placeholders}) ORDER BY rowid`,
  )
    .bind(...taskIds)
    .all<DocFactRow>();
  return rows.results.map((row) => ({
    taskId: row.task_id,
    r2Key: row.r2_key,
    summary: row.summary,
    facts: JSON.parse(row.facts) as Record<string, unknown>,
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
