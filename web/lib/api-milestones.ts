// Milestone API client — mirrors `worker/src/routes/milestones.ts` exactly.
//
// - `GET  /api/milestones?day=YYYY-MM-DD` → `200 { milestones: Array<Milestone
//   & { documents: Array<{ id, filename }> }> }` (`day` defaults to UTC today;
//   malformed → 422).
// - `PATCH /api/milestones/:id` `{ done }` → `200 { milestone }` (404 unknown
//   id, 422 non-boolean `done`).
// - `POST  /api/milestones/generate` `{ day?, model? }` → `201 { milestones,
//   created: true }` (one gateway call) or `200 { milestones, created: false }`
//   when the day already has rows; `422 malformed milestone output` on a bad
//   model reply (no rows inserted).
// - `POST /api/milestones/:id/documents` `{ filename, text }` → `200
//   { document }` — the client-extracted proof text, stored verbatim.
// - `GET  /api/milestones/:id/documents` → `200 { documents }`.
//
// Every route answers JSON, so the frozen `apiRequest` client parses them all
// (no 204 empty-body arm anywhere on this surface).

import { apiRequest } from "./api.ts";

/** Proof chip inlined on each milestone of the day list (no N+1). */
export interface MilestoneDocumentChip {
  id: string;
  filename: string;
}

export interface Milestone {
  id: string;
  taskId: string | null;
  day: string;
  title: string;
  dueTime: string | null;
  /** Provenance naming which context record produced this milestone. */
  source: string;
  done: boolean;
  createdAt: string;
  documents: MilestoneDocumentChip[];
}

export interface MilestoneDocument {
  id: string;
  filename: string;
  createdAt: string;
}

export interface GenerateMilestonesResult {
  milestones: Milestone[];
  created: boolean;
}

export async function listMilestones(
  dayISO: string,
): Promise<{ milestones: Milestone[] }> {
  return apiRequest<{ milestones: Milestone[] }>(
    "GET",
    `/milestones?day=${encodeURIComponent(dayISO)}`,
  );
}

/** Every milestone in an inclusive date range (week grid completion colours). */
export async function listMilestonesRange(
  fromISO: string,
  toISO: string,
): Promise<{ milestones: Milestone[] }> {
  return apiRequest<{ milestones: Milestone[] }>(
    "GET",
    `/milestones?from=${encodeURIComponent(fromISO)}&to=${encodeURIComponent(toISO)}`,
  );
}

export async function setMilestoneDone(
  id: string,
  done: boolean,
): Promise<{ milestone: Milestone }> {
  return apiRequest<{ milestone: Milestone }>(
    "PATCH",
    `/milestones/${id}`,
    { done },
  );
}

export async function listMilestoneDocuments(
  id: string,
): Promise<{ documents: MilestoneDocument[] }> {
  return apiRequest<{ documents: MilestoneDocument[] }>(
    "GET",
    `/milestones/${id}/documents`,
  );
}

export async function addMilestoneDocument(
  id: string,
  input: { filename: string; text: string },
): Promise<{ document: MilestoneDocument }> {
  return apiRequest<{ document: MilestoneDocument }>(
    "POST",
    `/milestones/${id}/documents`,
    input,
  );
}

// The worker reads the body with `request.json()` (malformed JSON → 400), so
// the body is always an object: `{ day }` when the caller names an explicit
// UTC date, `{}` for "let the worker default to UTC today". DayNav always
// sends an explicit `YYYY-MM-DD` (spec §3.4).
export async function generateMilestones(
  dayISO?: string,
): Promise<GenerateMilestonesResult> {
  return apiRequest<GenerateMilestonesResult>(
    "POST",
    "/milestones/generate",
    dayISO === undefined ? {} : { day: dayISO },
  );
}
