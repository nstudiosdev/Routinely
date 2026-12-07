// Task API client — mirrors `worker/src/routes/tasks.ts` (CRUD) and
// `worker/src/routes/documents.ts` (document intake) exactly.
//
// - `GET    /api/tasks`                  → `200 { tasks: Task[] }`
// - `POST   /api/tasks`                  → `201 { task }` (422 on invalid body)
// - `PATCH  /api/tasks/:id`              → `200 { task }` (404/422)
// - `DELETE /api/tasks/:id`              → `204` (idempotent)
// - `GET    /api/tasks/:id/documents`    → `200 { documents: TaskDocument[] }`
// - `POST   /api/tasks/:id/documents`    → `202 { documentId, status }`
//   with `{ filename, text }` — the client-extracted text only (the Worker
//   never parses files; see `lib/extract.ts`).

import { apiRequest, ApiError } from "./api.ts";
import { getToken, clearToken } from "./token-store.ts";

export type TaskType = "obligation" | "hobby";
export type TaskSource = "manual" | "education" | "work";
export type VerificationMode = "full" | "acknowledge";
export type DocumentStatus = "pending" | "cached" | "failed";

export interface Task {
  id: string;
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
  createdAt: string;
}

/** Mirrors the worker's `createBodySchema` fields (all but `title` optional). */
export interface CreateTaskInput {
  title: string;
  description?: string;
  type: TaskType;
  source?: TaskSource;
  estHoursPerWeek?: number;
  estMinutesPerDay?: number;
  deadline?: string | null;
  acceptanceCriteria?: string | null;
  proofType?: string | null;
}

/** Mirrors the worker's `patchBodySchema` — the same fields, all optional. */
export type UpdateTaskPatch = Partial<CreateTaskInput>;

export interface TaskDocument {
  documentId: string;
  filename: string;
  status: DocumentStatus;
  error: string | null;
  summary: string;
}

export async function listTasks(): Promise<{ tasks: Task[] }> {
  return apiRequest<{ tasks: Task[] }>("GET", "/tasks");
}

export async function createTask(input: CreateTaskInput): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>("POST", "/tasks", input);
}

export async function updateTask(
  id: string,
  patch: UpdateTaskPatch,
): Promise<{ task: Task }> {
  return apiRequest<{ task: Task }>("PATCH", `/tasks/${id}`, patch);
}

// DELETE answers 204 with an empty body, which `apiRequest` cannot parse
// (`response.json()` on no content); `api.ts` is frozen by the plan, so the
// delete rides `fetch` directly under the same bearer/401 contract.
export async function deleteTask(id: string): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api/tasks/${id}`, { method: "DELETE", headers });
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

export async function listTaskDocuments(
  taskId: string,
): Promise<{ documents: TaskDocument[] }> {
  return apiRequest<{ documents: TaskDocument[] }>("GET", `/tasks/${taskId}/documents`);
}

export async function addTaskDocument(
  taskId: string,
  input: { filename: string; text: string },
): Promise<{ documentId: string; status: string }> {
  return apiRequest<{ documentId: string; status: string }>(
    "POST",
    `/tasks/${taskId}/documents`,
    input,
  );
}
