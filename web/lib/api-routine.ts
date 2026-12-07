// Routine API client — mirrors `worker/src/routes/routines.ts` exactly.
//
// - `GET  /api/routines/latest`                → `{ routineId, version, status, blocks }`
//   (`start`/`end` in minutes from midnight; no routine → `status: "none"`)
// - `PATCH /api/routines/:id/blocks/:blockId` → `{ block }` (move `{ day,
//   startMinutes }`, resize `{ startMinutes?, endMinutes? }`)
// - `POST /api/routines/generate`             → draft or `needs_questions`
// - `POST /api/routines/:id/regenerate`      → same shape, new version
// - `POST /api/routines/:id/accept`          → `204` (empty body, so `fetch`
//   rides directly like `deleteTask` — `api.ts` is frozen and only parses JSON)

import { apiRequest, ApiError } from "./api.ts";
import { getToken, clearToken } from "./token-store.ts";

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

export async function getLatestRoutine(): Promise<LatestRoutine> {
  return apiRequest<LatestRoutine>("GET", "/routines/latest");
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

// Accept answers 204 with an empty body, which `apiRequest` cannot parse
// (`response.json()` on no content); `api.ts` is frozen by the plan, so the
// accept rides `fetch` directly under the same bearer/401 contract.
export async function acceptRoutine(routineId: string): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api/routines/${routineId}/accept`, {
    method: "POST",
    headers,
  });
  if (response.status === 204) return;
  if (response.status === 401) {
    clearToken();
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("auth:unauthorized"));
    }
  }
  let message = `Request failed with status ${response.status}`;
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null && "error" in data) {
      const detail = (data as { error: unknown }).error;
      if (typeof detail === "string" && detail.length > 0) message = detail;
    }
  } catch {
    // Non-JSON error body — keep the status-derived message.
  }
  throw new ApiError(message, response.status);
}
