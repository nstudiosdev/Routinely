import { z } from "zod";
import type { Env } from "../env";
import {
  getMilestone,
  insertMilestoneDocument,
  listMilestoneDocuments,
  listMilestoneDocumentsForDay,
  listMilestonesForDay,
  setMilestoneDone,
} from "../db/queries";
import { HttpError, requireAuth, type Context } from "../middleware/auth";

// Schemas ---------------------------------------------------------------------

/**
 * Body accepted by `PATCH /api/milestones/:id` (plan Task 3): the tick.
 * A non-boolean `done` is a client error (422), never coerced.
 */
const patchBodySchema = z.object({
  done: z.boolean({ message: "done must be a boolean" }),
});

/**
 * Body accepted by `POST /api/milestones/:id/documents`: the client-extracted
 * proof text. The Worker stores it **verbatim** — no queue, no summary
 * (spec §3.4; verification is human/AI-later).
 */
const createDocumentBodySchema = z.object({
  filename: z.string().min(1, "filename must not be empty"),
  text: z.string().min(1, "text must not be empty"),
});

/** Strict `YYYY-MM-DD` — the only day format the routes accept. */
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function validationMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join("; ");
}

// Helpers ---------------------------------------------------------------------

/** Reads the JSON body; malformed JSON is a client error, not a crash. */
async function parseBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "invalid JSON body");
  }
}

/** Adapter: router-level `Request` → the minimal `Context` `requireAuth` takes. */
function contextFor(request: Request, env: Env): Context {
  return { req: { header: (name) => request.headers.get(name) }, env };
}

/**
 * Resolves `?day=`: absent (or empty) falls back to UTC today; a present but
 * malformed value is a client error rather than a silently widened query.
 */
function resolveDay(request: Request): string {
  const raw = new URL(request.url).searchParams.get("day");
  if (raw === null || raw === "") return new Date().toISOString().slice(0, 10);
  if (!DAY_PATTERN.test(raw)) {
    throw new HttpError(422, "day: must be YYYY-MM-DD");
  }
  return raw;
}

// Handlers --------------------------------------------------------------------

async function listMilestones(request: Request, env: Env): Promise<Response> {
  const day = resolveDay(request);
  const milestones = await listMilestonesForDay(env, day);

  // One grouped follow-up for the whole list — documents are grouped by
  // milestone_id in memory instead of queried per milestone (no N+1).
  const documentsByMilestone = new Map<string, Array<{ id: string; filename: string }>>();
  if (milestones.length > 0) {
    for (const ref of await listMilestoneDocumentsForDay(env, day)) {
      const bucket = documentsByMilestone.get(ref.milestoneId) ?? [];
      bucket.push({ id: ref.id, filename: ref.filename });
      documentsByMilestone.set(ref.milestoneId, bucket);
    }
  }

  return Response.json({
    milestones: milestones.map((milestone) => ({
      ...milestone,
      documents: documentsByMilestone.get(milestone.id) ?? [],
    })),
  });
}

async function updateMilestone(
  request: Request,
  env: Env,
  id: string,
): Promise<Response> {
  const parsed = patchBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  const milestone = await getMilestone(env, id);
  if (milestone === null) throw new HttpError(404, "milestone not found");

  await setMilestoneDone(env, id, parsed.data.done);
  return Response.json({ milestone: { ...milestone, done: parsed.data.done } });
}

async function createDocument(
  request: Request,
  env: Env,
  milestoneId: string,
): Promise<Response> {
  // Unknown milestone before body checks (same precedence as
  // `POST /api/tasks/:id/documents`).
  if (!(await getMilestone(env, milestoneId))) {
    throw new HttpError(404, "milestone not found");
  }

  const parsed = createDocumentBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  await insertMilestoneDocument(env, { milestoneId, ...parsed.data });

  // `insertMilestoneDocument` writes without returning a row, so read the
  // milestone's documents back — the newest row (highest rowid) is this one.
  const documents = await listMilestoneDocuments(env, milestoneId);
  const document = documents[documents.length - 1];
  if (document === undefined) throw new HttpError(404, "milestone not found");

  return Response.json({ document });
}

async function listDocuments(env: Env, milestoneId: string): Promise<Response> {
  if (!(await getMilestone(env, milestoneId))) {
    throw new HttpError(404, "milestone not found");
  }
  return Response.json({ documents: await listMilestoneDocuments(env, milestoneId) });
}

// Route -----------------------------------------------------------------------

/** Matches `/api/milestones/<id>` and captures the id (single path segment). */
const MILESTONES_ITEM_PATH = /^\/api\/milestones\/([^/]+)$/;
/** Matches `/api/milestones/<id>/documents` and captures the milestone id. */
const MILESTONES_DOCUMENTS_PATH = /^\/api\/milestones\/([^/]+)\/documents$/;

/**
 * Daily milestones (plan Task 3, spec §3.4) — every route requires a session
 * (`requireAuth`):
 *
 * - `GET   /api/milestones?day=YYYY-MM-DD` → `200 { milestones: Array<Milestone
 *        & { documents: Array<{ id, filename }> }> }` — `day` defaults to UTC
 *        today when absent; a malformed value is `422`. Documents are inlined
 *        with one grouped follow-up query (no N+1).
 * - `PATCH /api/milestones/:id` `{ done }` → `200 { milestone }` (404 unknown
 *        id, 422 non-boolean `done`).
 * - `POST  /api/milestones/:id/documents` `{ filename, text }` → `200
 *        { document }` — stored verbatim, no queue/summary (404 unknown
 *        milestone, 422 on empty fields).
 * - `GET   /api/milestones/:id/documents` → `200 { documents }`.
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleMilestones(
  request: Request,
  env: Env,
): Promise<Response> {
  await requireAuth(contextFor(request, env));

  const url = new URL(request.url);
  const documentsId = MILESTONES_DOCUMENTS_PATH.exec(url.pathname)?.[1];
  const itemId = MILESTONES_ITEM_PATH.exec(url.pathname)?.[1];

  switch (request.method) {
    case "GET":
      if (documentsId !== undefined) return listDocuments(env, documentsId);
      if (itemId === undefined) return listMilestones(request, env);
      break;
    case "POST":
      if (documentsId !== undefined) return createDocument(request, env, documentsId);
      break;
    case "PATCH":
      if (itemId !== undefined) return updateMilestone(request, env, itemId);
      break;
  }
  throw new HttpError(404, "not found");
}
