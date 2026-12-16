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

/** Reads one routine by id; `null` when it does not exist. */
export async function getRoutine(env: Env, id: string): Promise<Routine | null> {
  const row = await env.DB.prepare(
    "SELECT id, version, status, generated_from FROM routines WHERE id = ?",
  )
    .bind(id)
    .first<RoutineRow>();
  return row ? toRoutine(row) : null;
}

/**
 * Marks the routine `active` (explicit Accept — nothing else ever activates a
 * version) and atomically moves every other active routine to `superseded`.
 * Accepting an older version therefore also serves as one-tap rollback
 * (spec §5), which is exactly "previous active → superseded".
 */
export async function acceptRoutine(env: Env, id: string): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE routines SET status = 'superseded' WHERE status = 'active' AND id <> ?",
    ).bind(id),
    env.DB.prepare("UPDATE routines SET status = 'active' WHERE id = ?").bind(id),
  ]);
}

/**
 * Deletes one routine row; `schedule_blocks.routine_id … ON DELETE CASCADE`
 * (0001_init.sql) removes that version's blocks with it. Routines are
 * otherwise append-only (spec §4), so this is the ONE sanctioned removal —
 * exposed solely through the chat `reset_routine` tool.
 */
export async function deleteRoutine(env: Env, id: string): Promise<void> {
  await env.DB.prepare("DELETE FROM routines WHERE id = ?").bind(id).run();
}

/**
 * Deletes EVERY routine row and returns how many routines were removed (Task
 * 16.5). `RETURNING id` is what counts: D1's `meta.changes` also reports the
 * FK-cascaded `schedule_blocks` rows, which is not the number this tool
 * promises. `schedule_blocks.routine_id … ON DELETE CASCADE` (0001_init.sql)
 * takes every version's blocks with it, so the schedule grid truly returns to
 * its empty state instead of resurrecting an older version.
 *
 * This is the one deliberate exception to routine append-only-ness: an
 * explicit user-requested reset means GONE, whereas re-plans/regenerates still
 * preserve version history. 0 means there was nothing to reset.
 */
export async function deleteAllRoutines(env: Env): Promise<number> {
  const rows = await env.DB.prepare("DELETE FROM routines RETURNING id").all<{
    id: string;
  }>();
  return rows.results.length;
}

// Schedule blocks -------------------------------------------------------------

/** Row shape accepted when persisting the blocks of a generated routine. */
export interface NewScheduleBlock {
  id: string;
  taskId: string | null;
  /** 0 = Sunday … 6 = Saturday (day_of_week). */
  day: number;
  /** 'HH:MM' */
  start: string;
  /** 'HH:MM' */
  end: string;
  kind: "fixed" | "flexible";
  /** NULL = weekly template seed; a date = one board week's private copy. */
  weekStart?: string | null;
}

/** Inserts one routine's blocks in a single transactional batch. */
export async function insertScheduleBlocks(
  env: Env,
  routineId: string,
  blocks: NewScheduleBlock[],
): Promise<void> {
  if (blocks.length === 0) return;
  await env.DB.batch(
    blocks.map((b) =>
      env.DB.prepare(
        `INSERT INTO schedule_blocks
           (id, routine_id, task_id, day_of_week, start_time, end_time, kind, week_start)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(b.id, routineId, b.taskId, b.day, b.start, b.end, b.kind, b.weekStart ?? null),
    ),
  );
}

/** Reads one block's identity; `null` when it does not exist (or was deleted). */
export async function getScheduleBlock(
  env: Env,
  id: string,
): Promise<{
  id: string;
  routineId: string;
  taskId: string | null;
  weekStart: string | null;
} | null> {
  const row = await env.DB.prepare(
    "SELECT id, routine_id, task_id, week_start FROM schedule_blocks WHERE id = ?",
  )
    .bind(id)
    .first<{
      id: string;
      routine_id: string;
      task_id: string | null;
      week_start: string | null;
    }>();
  return row
    ? {
        id: row.id,
        routineId: row.routine_id,
        taskId: row.task_id,
        weekStart: row.week_start,
      }
    : null;
}

// Fixed events ----------------------------------------------------------------

/** Raw `fixed_events` row — callers map `recurRule` to weekday numbers. */
export interface FixedEventRecord {
  id: string;
  title: string;
  recurRule: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

interface FixedEventRow {
  id: string;
  title: string;
  recur_rule: string;
  start_time: string;
  duration_minutes: number;
  buffer_before_minutes: number;
  buffer_after_minutes: number;
}

const FIXED_EVENT_COLUMNS = `id, title, recur_rule, start_time, duration_minutes,
  buffer_before_minutes, buffer_after_minutes`;

function toFixedEvent(row: FixedEventRow): FixedEventRecord {
  return {
    id: row.id,
    title: row.title,
    recurRule: row.recur_rule,
    startTime: row.start_time,
    durationMinutes: row.duration_minutes,
    bufferBeforeMinutes: row.buffer_before_minutes,
    bufferAfterMinutes: row.buffer_after_minutes,
  };
}

export async function listFixedEvents(env: Env): Promise<FixedEventRecord[]> {
  const rows = await env.DB.prepare(
    `SELECT ${FIXED_EVENT_COLUMNS} FROM fixed_events ORDER BY rowid`,
  ).all<FixedEventRow>();
  return rows.results.map(toFixedEvent);
}

/** Insert shape for a fixed event (off-timings POST, plan Task 2). */
export interface NewFixedEvent {
  title: string;
  recurRule: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

export async function insertFixedEvent(
  env: Env,
  event: NewFixedEvent,
): Promise<FixedEventRecord> {
  const created: FixedEventRecord = { ...event, id: crypto.randomUUID() };
  await env.DB.prepare(
    `INSERT INTO fixed_events (${FIXED_EVENT_COLUMNS})
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      created.id,
      created.title,
      created.recurRule,
      created.startTime,
      created.durationMinutes,
      created.bufferBeforeMinutes,
      created.bufferAfterMinutes,
    )
    .run();
  return created;
}

// Mutable FixedEvent fields only — `id` is immutable, so every key here maps
// to a fixed column name (never interpolated from input).
const FIXED_EVENT_PATCH_COLUMNS: Record<string, string> = {
  title: "title",
  recurRule: "recur_rule",
  startTime: "start_time",
  durationMinutes: "duration_minutes",
  bufferBeforeMinutes: "buffer_before_minutes",
  bufferAfterMinutes: "buffer_after_minutes",
};

/**
 * Applies a partial update and returns the fresh row; `null` when the id does
 * not exist (the caller turns that into a 404).
 */
export async function updateFixedEvent(
  env: Env,
  id: string,
  patch: Partial<Omit<FixedEventRecord, "id">>,
): Promise<FixedEventRecord | null> {
  const assignments: string[] = [];
  const values: unknown[] = [];
  for (const [field, column] of Object.entries(FIXED_EVENT_PATCH_COLUMNS)) {
    if (field in patch) {
      assignments.push(`${column} = ?`);
      values.push(patch[field as keyof Omit<FixedEventRecord, "id">]);
    }
  }
  if (assignments.length > 0) {
    await env.DB.prepare(
      `UPDATE fixed_events SET ${assignments.join(", ")} WHERE id = ?`,
    )
      .bind(...values, id)
      .run();
  }
  const row = await env.DB.prepare(
    `SELECT ${FIXED_EVENT_COLUMNS} FROM fixed_events WHERE id = ?`,
  )
    .bind(id)
    .first<FixedEventRow>();
  return row ? toFixedEvent(row) : null;
}

/** Deletes one fixed event; `false` when the id did not exist (→ 404). */
export async function deleteFixedEvent(env: Env, id: string): Promise<boolean> {
  const result = await env.DB.prepare("DELETE FROM fixed_events WHERE id = ?")
    .bind(id)
    .run();
  return result.meta.changes > 0;
}

// Profiles --------------------------------------------------------------------

/**
 * `profiles.settings` JSON for the signed-in user (restrictions, available
 * hours window). Missing row / malformed JSON → `{}` (nothing asserted).
 */
export async function getProfileSettings(
  env: Env,
  googleSub: string,
): Promise<Record<string, unknown>> {
  const row = await env.DB.prepare("SELECT settings FROM profiles WHERE google_sub = ?")
    .bind(googleSub)
    .first<{ settings: string }>();
  if (row === null) return {};
  try {
    const parsed: unknown = JSON.parse(row.settings);
    return typeof parsed === "object" && parsed !== null
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/**
 * Merges `settings` into `profiles.settings` for the signed-in user (Task
 * 11's `PUT /api/settings`): a missing row is inserted; on an existing row
 * only the provided keys are replaced — unrelated keys (future stated
 * restrictions) survive. Read-merge-write is not transactional; Phase A is a
 * single user editing their own window, so last write wins.
 */
export async function setProfileSettings(
  env: Env,
  googleSub: string,
  settings: Record<string, unknown>,
): Promise<void> {
  const existing = await getProfileSettings(env, googleSub);
  await env.DB.prepare(
    `INSERT INTO profiles (id, google_sub, settings)
     VALUES (?, ?, ?)
     ON CONFLICT(google_sub) DO UPDATE SET settings = excluded.settings`,
  )
    .bind(crypto.randomUUID(), googleSub, JSON.stringify({ ...existing, ...settings }))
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

/**
 * The last `limit` feedback reasons, oldest first — fed into every future
 * generation prompt (spec §3 invariant). The limit is clamped so the query
 * can never be asked for an unbounded window.
 */
export async function listReplanFeedback(
  env: Env,
  limit: number,
): Promise<{ blockId: string; reason: string }[]> {
  const bounded = Math.min(50, Math.max(1, Math.trunc(limit)));
  const rows = await env.DB.prepare(
    `SELECT block_id, reason FROM replan_feedback
     ORDER BY rowid DESC LIMIT ?`,
  )
    .bind(bounded)
    .all<{ block_id: string; reason: string }>();
  return rows.results
    .map((row) => ({ blockId: row.block_id, reason: row.reason }))
    .reverse(); // chronological for the prompt
}

// Milestones -----------------------------------------------------------------

const MILESTONE_COLUMNS = `id, task_id, day, title, due_time, source, done, created_at`;

interface MilestoneRow {
  id: string;
  task_id: string | null;
  day: string;
  title: string;
  due_time: string | null;
  source: string;
  done: number; // INTEGER 0/1, mapped to boolean on read
  created_at: string;
}

/** Insert shape for a daily milestone (spec §3.4). */
export interface NewMilestone {
  taskId: string | null;
  day: string;
  title: string;
  dueTime: string | null;
  source: string;
}

export interface Milestone extends NewMilestone {
  id: string;
  done: boolean;
  createdAt: string;
}

function toMilestone(row: MilestoneRow): Milestone {
  return {
    id: row.id,
    taskId: row.task_id,
    day: row.day,
    title: row.title,
    dueTime: row.due_time,
    source: row.source,
    done: row.done !== 0,
    createdAt: row.created_at,
  };
}

export async function insertMilestone(env: Env, m: NewMilestone): Promise<Milestone> {
  const milestone: Milestone = {
    ...m,
    id: crypto.randomUUID(),
    done: false,
    createdAt: new Date().toISOString(),
  };
  await env.DB.prepare(
    `INSERT INTO milestones (${MILESTONE_COLUMNS})
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      milestone.id,
      milestone.taskId,
      milestone.day,
      milestone.title,
      milestone.dueTime,
      milestone.source,
      0,
      milestone.createdAt,
    )
    .run();
  return milestone;
}

/** Every milestone of one calendar day, oldest first. */
export async function listMilestonesForDay(env: Env, day: string): Promise<Milestone[]> {
  const rows = await env.DB.prepare(
    `SELECT ${MILESTONE_COLUMNS} FROM milestones WHERE day = ? ORDER BY rowid`,
  )
    .bind(day)
    .all<MilestoneRow>();
  return rows.results.map(toMilestone);
}

/**
 * Every milestone whose day falls in `[from, to]` (inclusive). The week grid
 * uses this once per load to colour blocks by completion; it does not need
 * proof-document chips, so the caller adds `documents: []`.
 */
export async function listMilestonesBetween(
  env: Env,
  from: string,
  to: string,
): Promise<Milestone[]> {
  const rows = await env.DB.prepare(
    `SELECT ${MILESTONE_COLUMNS} FROM milestones
     WHERE day >= ? AND day <= ?
     ORDER BY day, due_time, rowid`,
  )
    .bind(from, to)
    .all<MilestoneRow>();
  return rows.results.map(toMilestone);
}

export async function countMilestonesForDay(env: Env, day: string): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM milestones WHERE day = ?",
  )
    .bind(day)
    .first<{ count: number }>();
  return row?.count ?? 0;
}

/** Reads one milestone by id; `null` when it does not exist. */
export async function getMilestone(env: Env, id: string): Promise<Milestone | null> {
  const row = await env.DB.prepare(
    `SELECT ${MILESTONE_COLUMNS} FROM milestones WHERE id = ?`,
  )
    .bind(id)
    .first<MilestoneRow>();
  return row ? toMilestone(row) : null;
}

export async function setMilestoneDone(
  env: Env,
  id: string,
  done: boolean,
): Promise<void> {
  await env.DB.prepare("UPDATE milestones SET done = ? WHERE id = ?")
    .bind(done ? 1 : 0, id)
    .run();
}

/** Stores the extracted text of one proof document (client-extracted only). */
export async function insertMilestoneDocument(
  env: Env,
  d: { milestoneId: string; filename: string; text: string },
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO milestone_documents (milestone_id, filename, text, created_at)
     VALUES (?, ?, ?, ?)`,
  )
    .bind(d.milestoneId, d.filename, d.text, new Date().toISOString())
    .run();
}

/** Proof documents of one milestone, oldest first (chip data). */
export async function listMilestoneDocuments(
  env: Env,
  milestoneId: string,
): Promise<Array<{ id: string; filename: string; createdAt: string }>> {
  // milestone_documents has no id column (plan Task 1 schema); the row's
  // stable rowid serves as the document id the interface exposes.
  const rows = await env.DB.prepare(
    `SELECT CAST(rowid AS TEXT) AS id, filename, created_at
     FROM milestone_documents
     WHERE milestone_id = ? ORDER BY rowid`,
  )
    .bind(milestoneId)
    .all<{ id: string; filename: string; created_at: string }>();
  return rows.results.map((row) => ({
    id: row.id,
    filename: row.filename,
    createdAt: row.created_at,
  }));
}

/** One row per proof document of a single calendar day (plan Task 3). */
export interface MilestoneDocumentRef {
  milestoneId: string;
  id: string;
  filename: string;
}

/**
 * Every proof document of one day, joined to its milestone — the single
 * grouped follow-up `GET /api/milestones?day=` uses to inline documents
 * without an N+1 (one query for the whole list, not one per milestone).
 * The document id is the row's stable `rowid`, as `listMilestoneDocuments`
 * reads it.
 */
export async function listMilestoneDocumentsForDay(
  env: Env,
  day: string,
): Promise<MilestoneDocumentRef[]> {
  const rows = await env.DB.prepare(
    `SELECT CAST(d.rowid AS TEXT) AS id, d.filename, m.id AS milestone_id
     FROM milestone_documents d
     JOIN milestones m ON m.id = d.milestone_id
     WHERE m.day = ? ORDER BY d.rowid`,
  )
    .bind(day)
    .all<{ id: string; filename: string; milestone_id: string }>();
  return rows.results.map((row) => ({
    milestoneId: row.milestone_id,
    id: row.id,
    filename: row.filename,
  }));
}

/** Row shape of `schedule_blocks` as `updateScheduleBlock` returns it. */
export interface ScheduleBlockRecord {
  id: string;
  routineId: string;
  taskId: string | null;
  /** 0 = Sunday … 6 = Saturday (day_of_week). */
  day: number;
  /** 'HH:MM' */
  start: string;
  /** 'HH:MM' */
  end: string;
  kind: "fixed" | "flexible";
  /** NULL = weekly template; a date = that board week's private copy. */
  weekStart: string | null;
}

// Mutable ScheduleBlock fields only — `id`/`routineId` are immutable, so every
// key here maps to a fixed column name (never interpolated from input).
const SCHEDULE_BLOCK_PATCH_COLUMNS: Record<string, string> = {
  day: "day_of_week",
  start: "start_time",
  end: "end_time",
};

/**
 * Applies a partial update and returns the fresh row; `null` when the id does
 * not exist. This is the ONLY writer of existing schedule blocks (plan Task 7
 * move/resize ops persist through it), mirroring `updateFixedEvent`.
 */
export async function updateScheduleBlock(
  env: Env,
  id: string,
  patch: Partial<Pick<ScheduleBlockRecord, "day" | "start" | "end">>,
): Promise<ScheduleBlockRecord | null> {
  const assignments: string[] = [];
  const values: unknown[] = [];
  for (const [field, column] of Object.entries(SCHEDULE_BLOCK_PATCH_COLUMNS)) {
    if (field in patch) {
      assignments.push(`${column} = ?`);
      values.push(patch[field as keyof Pick<ScheduleBlockRecord, "day" | "start" | "end">]);
    }
  }
  if (assignments.length > 0) {
    await env.DB.prepare(
      `UPDATE schedule_blocks SET ${assignments.join(", ")} WHERE id = ?`,
    )
      .bind(...values, id)
      .run();
  }
  const row = await env.DB.prepare(
    `SELECT id, routine_id, task_id, day_of_week, start_time, end_time, kind, week_start
     FROM schedule_blocks WHERE id = ?`,
  )
    .bind(id)
    .first<{
      id: string;
      routine_id: string;
      task_id: string | null;
      day_of_week: number;
      start_time: string;
      end_time: string;
      kind: string;
      week_start: string | null;
    }>();
  return row
    ? {
        id: row.id,
        routineId: row.routine_id,
        taskId: row.task_id,
        day: row.day_of_week,
        start: row.start_time,
        end: row.end_time,
        kind: row.kind as "fixed" | "flexible",
        weekStart: row.week_start,
      }
    : null;
}

/**
 * Every block of one routine, oldest first — the single read behind
 * `GET /api/routines/latest` and the post-write re-read of the block PATCH
 * route. Read-only; all block writes still go through `updateScheduleBlock`
 * (via `ai/ops.ts`).
 */
export async function listScheduleBlocks(
  env: Env,
  routineId: string,
  weekStart: string | null = null,
): Promise<ScheduleBlockRecord[]> {
  const rows = await env.DB.prepare(
    `SELECT id, routine_id, task_id, day_of_week, start_time, end_time, kind, week_start
     FROM schedule_blocks
     WHERE routine_id = ?
       AND ((week_start IS NULL AND ? IS NULL) OR week_start = ?)
     ORDER BY rowid`,
  )
    .bind(routineId, weekStart, weekStart)
    .all<{
      id: string;
      routine_id: string;
      task_id: string | null;
      day_of_week: number;
      start_time: string;
      end_time: string;
      kind: string;
      week_start: string | null;
    }>();
  return rows.results.map((row) => ({
    id: row.id,
    routineId: row.routine_id,
    taskId: row.task_id,
    day: row.day_of_week,
    start: row.start_time,
    end: row.end_time,
    kind: row.kind as "fixed" | "flexible",
    weekStart: row.week_start,
  }));
}

/** Distinct week buckets of a routine (NULL = the weekly template seed). */
export async function listWeekStarts(
  env: Env,
  routineId: string,
): Promise<Array<string | null>> {
  const rows = await env.DB.prepare(
    `SELECT DISTINCT week_start FROM schedule_blocks
     WHERE routine_id = ? ORDER BY week_start`,
  )
    .bind(routineId)
    .all<{ week_start: string | null }>();
  return rows.results.map((row) => row.week_start);
}

// Block submissions (per-occurrence completion) ------------------------------
export interface BlockSubmission {
  blockId: string;
  /** 'YYYY-MM-DD' local date of the occurrence. */
  day: string;
  createdAt: string;
}

/** Every submission whose occurrence date falls in `[from, to]`. */
export async function listBlockSubmissionsBetween(
  env: Env,
  from: string,
  to: string,
): Promise<BlockSubmission[]> {
  const rows = await env.DB.prepare(
    `SELECT block_id, day, created_at FROM block_submissions
     WHERE day >= ? AND day <= ?
     ORDER BY day, block_id`,
  )
    .bind(from, to)
    .all<{ block_id: string; day: string; created_at: string }>();
  return rows.results.map((row) => ({
    blockId: row.block_id,
    day: row.day,
    createdAt: row.created_at,
  }));
}

/** Marks one block occurrence submitted (insert, idempotent) or clears it. */
export async function setBlockSubmission(
  env: Env,
  blockId: string,
  day: string,
  submitted: boolean,
): Promise<void> {
  if (submitted) {
    await env.DB.prepare(
      `INSERT INTO block_submissions (block_id, day, created_at)
       VALUES (?, ?, ?)
       ON CONFLICT(block_id, day) DO NOTHING`,
    )
      .bind(blockId, day, new Date().toISOString())
      .run();
    return;
  }
  await env.DB.prepare(
    "DELETE FROM block_submissions WHERE block_id = ? AND day = ?",
  )
    .bind(blockId, day)
    .run();
}

// Whole-account wipe (Task 25) ------------------------------------------------

/** Rows removed per table by `clearAllUserData` (the chat summary's numbers). */
export interface ClearedDataCounts {
  tasks: number;
  documents: number;
  offtimes: number;
  routines: number;
  blocks: number;
  milestones: number;
  milestoneDocuments: number;
  feedback: number;
}

/**
 * Deletes EVERY row the app owns for the (single-user, Phase A) account:
 * proof documents, milestones, replan feedback, schedule blocks, routines,
 * task documents, tasks, fixed events (off-times) and the profile settings
 * row. The ONE deliberate whole-account wipe — exposed solely through the
 * chat `clear_everything { confirm: true }` tool.
 *
 * Order is children-before-parents, so no DELETE ever trips a foreign key
 * (milestone_documents → milestones, replan_feedback → schedule_blocks,
 * schedule_blocks → routines/tasks, task_documents → tasks). One `DB.batch`
 * is one D1 transaction: a failure rolls the whole wipe back instead of
 * leaving a half-cleared account.
 *
 * `RETURNING` is what counts: `meta.changes` also reports FK-cascaded rows,
 * which is not the per-table number the tool promises. Every table's rows
 * are counted from its own statement's result, so the numbers always add up
 * to what was actually deleted there.
 */
export async function clearAllUserData(env: Env): Promise<ClearedDataCounts> {
  const results = await env.DB.batch([
    env.DB.prepare("DELETE FROM milestone_documents RETURNING rowid"),
    env.DB.prepare("DELETE FROM milestones RETURNING id"),
    env.DB.prepare("DELETE FROM replan_feedback RETURNING rowid"),
    env.DB.prepare("DELETE FROM block_submissions RETURNING rowid"),
    env.DB.prepare("DELETE FROM schedule_blocks RETURNING id"),
    env.DB.prepare("DELETE FROM routines RETURNING id"),
    env.DB.prepare("DELETE FROM task_documents RETURNING id"),
    env.DB.prepare("DELETE FROM tasks RETURNING id"),
    env.DB.prepare("DELETE FROM fixed_events RETURNING id"),
    env.DB.prepare("DELETE FROM profiles RETURNING id"),
  ]);
  const count = (index: number): number => results[index]?.results.length ?? 0;
  return {
    milestoneDocuments: count(0),
    milestones: count(1),
    feedback: count(2),
    blocks: count(4),
    routines: count(5),
    documents: count(6),
    tasks: count(7),
    offtimes: count(8),
  };
}
