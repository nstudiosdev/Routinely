// Off-timing API client — mirrors `worker/src/routes/offtimes.ts` exactly.
//
// - `GET    /api/offtimes`     → `200 { fixedEvents: FixedEventRecord[] }`
// - `POST   /api/offtimes`     → `201 { fixedEvent }` (422 on an invalid body:
//        non-HH:MM `startTime`, `durationMinutes` < 1 / non-integer, a
//        `recurRule` naming no day)
// - `PATCH  /api/offtimes/:id` → `200 { fixedEvent }` (404 unknown id, 422)
// - `DELETE /api/offtimes/:id` → `204` (404 unknown id)
//
// The JSON-body routes ride the frozen `apiRequest` client; DELETE answers
// 204 with an empty body (which `response.json()` cannot parse), so it rides
// `fetch` directly under the same bearer/401 contract — the exact precedent
// `lib/api-tasks.ts#deleteTask` sets for 204/no-body routes.

import { apiRequest, ApiError } from "./api.ts";
import { getToken, clearToken } from "./token-store.ts";

/** One recurring off-timing frame — the worker's `FixedEventRecord` verbatim. */
export interface Offtime {
  id: string;
  title: string;
  recurRule: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

/** Mirrors the worker's `createBodySchema` (buffers optional, 0 = no buffer). */
export interface CreateOfftimeInput {
  title: string;
  recurRule: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
}

/** Mirrors the worker's `patchBodySchema` — the same fields, all optional. */
export type UpdateOfftimePatch = Partial<CreateOfftimeInput>;

export async function listOfftimes(): Promise<{ fixedEvents: Offtime[] }> {
  return apiRequest<{ fixedEvents: Offtime[] }>("GET", "/offtimes");
}

export async function createOfftime(
  input: CreateOfftimeInput,
): Promise<{ fixedEvent: Offtime }> {
  return apiRequest<{ fixedEvent: Offtime }>("POST", "/offtimes", input);
}

export async function updateOfftime(
  id: string,
  patch: UpdateOfftimePatch,
): Promise<{ fixedEvent: Offtime }> {
  return apiRequest<{ fixedEvent: Offtime }>("PATCH", `/offtimes/${id}`, patch);
}

export async function deleteOfftime(id: string): Promise<void> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api/offtimes/${id}`, {
    method: "DELETE",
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
