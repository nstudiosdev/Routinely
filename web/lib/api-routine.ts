// Routine API client — mirrors `worker/src/routes/routines.ts` exactly.
//
// - `GET  /api/routines/latest`                → `{ routineId, version, status, blocks }`
//   (`start`/`end` in minutes from midnight; no routine → `status: "none"`)
// - `PATCH /api/routines/:id/blocks/:blockId` → `{ block }` (move `{ day,
//   startMinutes }`, resize `{ startMinutes?, endMinutes? }`)
// - `POST /api/routines/generate`             → draft or `needs_questions`
// - `POST /api/routines/:id/regenerate`      → same shape, new version
// - `POST /api/routines/:id/accept`          → `204` (empty body, resolved
//   to void by the guarded `apiRequest<void>` path)

import { apiRequest } from "./api.ts";

export type RoutineBlockKind = "fixed" | "flexible";

export interface RoutineBlock {
  id: string;
  taskId: string | null;
  /** 0 = Sunday … 6 = Saturday. */
  day: number;
  /** Minutes from midnight. */
  start: number;
  /** Minutes from midnight. */
  end: number;
  kind: RoutineBlockKind;
}

export type LatestRoutineStatus = "draft" | "active" | "superseded" | "none";

export interface LatestRoutine {
  routineId: string | null;
  version: number | null;
  status: LatestRoutineStatus | "needs_questions";
  blocks: RoutineBlock[];
  questions?: Array<string | { question: string }>;
}

export type MoveBlockBody = { day: number; startMinutes: number };

export type ResizeBlockBody = { startMinutes?: number; endMinutes?: number };

export type PatchBlockBody = MoveBlockBody | ResizeBlockBody;

export interface SetBlockBody {
  day: number;
  startMinutes: number;
  endMinutes: number;
}

/** Create one block for a task at a specific weekday/time. */
export interface CreateBlockInput {
  taskId: string;
  day: number;
  startMinutes: number;
  endMinutes: number;
  /** Board week this block belongs to; omitted = routine template. */
  weekStart?: string;
}

export async function createBlock(
  input: CreateBlockInput,
): Promise<{ routineId: string; version: number; block: RoutineBlock }> {
  return apiRequest<{ routineId: string; version: number; block: RoutineBlock }>(
    "POST",
    "/routines/blocks",
    input,
  );
}

/** One completed block occurrence (block row + calendar date). */
export interface BlockSubmission {
  blockId: string;
  day: string;
  createdAt?: string;
}

export async function listBlockSubmissions(
  fromISO: string,
  toISO: string,
): Promise<{ submissions: BlockSubmission[] }> {
  return apiRequest<{ submissions: BlockSubmission[] }>(
    "GET",
    `/routines/submissions?from=${encodeURIComponent(fromISO)}&to=${encodeURIComponent(toISO)}`,
  );
}

export async function setBlockSubmission(
  routineId: string,
  blockId: string,
  day: string,
  submitted: boolean,
): Promise<{ submission: { blockId: string; day: string } | null }> {
  return apiRequest<{ submission: { blockId: string; day: string } | null }>(
    "PUT",
    `/routines/${routineId}/blocks/${blockId}/submission`,
    { day, submitted },
  );
}

export interface GenerateRoutineResult {
  routineId: string | null;
  version: number | null;
  status: "draft" | "needs_questions";
  blocks?: RoutineBlock[];
  questions?: Array<string | { question: string }>;
  violations: unknown[];
  iterations: number;
  residual: unknown[];
}

export interface GenerateRoutineInput {
  answers?: string[];
  model?: string;
}

export interface ApplyWindowResult {
  applied: boolean;
  reason?: "no_routine";
  moved: number;
  kept: number;
  unplaced: number;
}

export async function getLatestRoutine(
  weekStart?: string,
  seedCurrent = false,
): Promise<LatestRoutine> {
  const params = new URLSearchParams();
  if (weekStart !== undefined) params.set("week_start", weekStart);
  if (seedCurrent) params.set("seed", "template");
  const query = params.size === 0 ? "" : `?${params.toString()}`;
  return apiRequest<LatestRoutine>("GET", `/routines/latest${query}`);
}

export type WeekSeedSource = "template" | "previous";

/** Explicitly fills an empty board week from the routine or the prior week. */
export async function seedWeek(
  routineId: string,
  weekStart: string,
  source: WeekSeedSource,
): Promise<{ blocks: RoutineBlock[] }> {
  return apiRequest<{ blocks: RoutineBlock[] }>(
    "POST",
    `/routines/${routineId}/weeks/${weekStart}/seed`,
    { source },
  );
}

/**
 * Re-place the latest routine's blocks into the current rhythm window.
 * Deterministic and instant: no model call. Called right after a preset save
 * so the board never shows blocks inside the new sleep window.
 */
export async function applyWindow(): Promise<ApplyWindowResult> {
  return apiRequest<ApplyWindowResult>("POST", "/routines/apply-window");
}

export async function patchBlock(
  routineId: string,
  blockId: string,
  body: PatchBlockBody,
): Promise<{ block: RoutineBlock }> {
  return apiRequest<{ block: RoutineBlock }>(
    "PATCH",
    `/routines/${routineId}/blocks/${blockId}`,
    body,
  );
}

/**
 * Exact placement from the block detail dialog: minute precision, validated
 * against the current window and the no-overlap rule on the worker.
 */
export async function setBlock(
  routineId: string,
  blockId: string,
  body: SetBlockBody,
): Promise<{ block: RoutineBlock }> {
  return apiRequest<{ block: RoutineBlock }>(
    "PUT",
    `/routines/${routineId}/blocks/${blockId}`,
    body,
  );
}

export async function generateRoutine(
  input?: GenerateRoutineInput,
): Promise<GenerateRoutineResult> {
  return apiRequest<GenerateRoutineResult>("POST", "/routines/generate", input);
}

export async function regenerateRoutine(
  routineId: string,
  input?: GenerateRoutineInput,
): Promise<GenerateRoutineResult> {
  return apiRequest<GenerateRoutineResult>(
    "POST",
    `/routines/${routineId}/regenerate`,
    input,
  );
}

// Accept answers 204 with an empty body, which `apiRequest<void>` resolves
// to void via the guarded empty-body path in `api.ts`.
export async function acceptRoutine(routineId: string): Promise<void> {
  await apiRequest<void>("POST", `/routines/${routineId}/accept`);
}
