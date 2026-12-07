// Off-timing API client — mirrors `worker/src/routes/offtimes.ts` exactly.
//
// - `GET    /api/offtimes`     → `200 { fixedEvents: FixedEventRecord[] }`
// - `POST   /api/offtimes`     → `201 { fixedEvent }` (422 on an invalid body:
//        non-HH:MM `startTime`, `durationMinutes` < 1 / non-integer, a
//        `recurRule` naming no day)
// - `PATCH  /api/offtimes/:id` → `200 { fixedEvent }` (404 unknown id, 422)
// - `DELETE /api/offtimes/:id` → `204` (404 unknown id)
//
// The JSON-body routes ride the guarded `apiRequest` client; DELETE answers
// 204 with an empty body, which `apiRequest<void>` resolves to void.

import { apiRequest } from "./api.ts";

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
  await apiRequest<void>("DELETE", `/offtimes/${id}`);
}
