import { z } from "zod";
import type { Env } from "../env";
import {
  getTask,
  insertPendingDocument,
  listDocumentsForTask,
} from "../db/queries";
import { HttpError, requireAuth, type Context } from "../middleware/auth";

// Schemas ---------------------------------------------------------------------

/**
 * Body accepted by `POST /api/tasks/:id/documents` (Task 7 brief):
 * `{ filename, text }`. The Worker never parses files — only the
 * client-extracted text arrives here (10 ms CPU rule).
 */
const createBodySchema = z.object({
  filename: z.string().min(1, "filename must not be empty"),
  text: z.string().min(1, "text must not be empty"),
});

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

/** sha256 hex of `taskId/filename` — the idempotency key for retries. */
async function documentIdFor(taskId: string, filename: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${taskId}/${filename}`),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// Handlers --------------------------------------------------------------------

async function createDocument(request: Request, env: Env, taskId: string): Promise<Response> {
  // Same precedence as PATCH /api/tasks/:id — unknown task before body checks.
  if (!(await getTask(env, taskId))) throw new HttpError(404, "task not found");

  const parsed = createBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  const { filename, text } = parsed.data;

  // Idempotent by filename hash: a retry re-POSTs the same body, hits the
  // same documentId, resets the row to pending and re-queues — no duplicates.
  const documentId = await documentIdFor(taskId, filename);
  await insertPendingDocument(env, {
    id: documentId,
    taskId,
    r2Key: `tasks/${taskId}/documents/${documentId}`,
    filename,
  });
  await env.SUMMARIZE_QUEUE.send({ documentId, taskId, filename, text });

  return Response.json({ documentId, status: "pending" }, { status: 202 });
}

async function listDocuments(env: Env, taskId: string): Promise<Response> {
  if (!(await getTask(env, taskId))) throw new HttpError(404, "task not found");
  return Response.json({ documents: await listDocumentsForTask(env, taskId) });
}

// Route -----------------------------------------------------------------------

/** Matches `/api/tasks/<id>/documents` and captures the task id. */
export const DOCUMENTS_PATH = /^\/api\/tasks\/([^/]+)\/documents$/;

/**
 * Document intake (Task 7):
 *
 * - `POST /api/tasks/:id/documents` `{ filename, text }`
 *   → `202 { documentId, status: 'pending' }` (404 unknown task, 422 invalid
 *   body, 401 unauthenticated). Inserts the pending row and enqueues
 *   `{ documentId, taskId, filename, text }` for the `summarize` queue.
 * - `GET  /api/tasks/:id/documents`
 *   → `200 { documents: TaskDocument[] }` — the attach sheet's chip data.
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleDocuments(request: Request, env: Env): Promise<Response> {
  await requireAuth(contextFor(request, env));

  const url = new URL(request.url);
  const taskId = DOCUMENTS_PATH.exec(url.pathname)?.[1];
  if (taskId === undefined) throw new HttpError(404, "not found");

  switch (request.method) {
    case "GET":
      return listDocuments(env, taskId);
    case "POST":
      return createDocument(request, env, taskId);
    default:
      throw new HttpError(404, "not found");
  }
}
