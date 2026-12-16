import { z } from "zod";
import type { Env } from "../env";
import {
  deleteTask,
  getTask,
  insertTask,
  listTasks,
  patchTask,
  type Task,
  type TaskDraft,
} from "../db/queries";
import { HttpError, requireAuth, type Context } from "../middleware/auth";

// Schemas ---------------------------------------------------------------------

const taskTypeSchema = z.enum(["obligation", "hobby"]);
const taskSourceSchema = z.enum(["manual", "education", "work"]);

/**
 * Body accepted by `POST /api/tasks` (Task 5 brief):
 * `{ title, description?, type, source?, estHoursPerWeek?, estMinutesPerDay?,
 *    deadline?, acceptanceCriteria?, proofType? }`
 *
 * `weight` and `verificationMode` are intentionally absent: manual entry has
 * no gravity weight yet (AI-assignable, spec §3) and the route derives the
 * verification mode from `type`.
 */
const createBodySchema = z.object({
  title: z.string().min(1, "title must not be empty").max(120),
  description: z.string().max(2_000).optional(),
  type: taskTypeSchema,
  source: taskSourceSchema.optional(),
  estHoursPerWeek: z.number().min(0).optional(),
  estMinutesPerDay: z.number().min(0).optional(),
  deadline: z.string().nullable().optional(),
  acceptanceCriteria: z.string().max(200).nullable().optional(),
  proofType: z.string().nullable().optional(),
});

/** Body accepted by `PATCH /api/tasks/:id` — the same fields, all optional. */
const patchBodySchema = createBodySchema.partial();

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

// Handlers --------------------------------------------------------------------

async function createTask(request: Request, env: Env): Promise<Response> {
  const parsed = createBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  const data = parsed.data;
  const draft: TaskDraft = {
    title: data.title,
    description: data.description ?? "",
    type: data.type,
    source: data.source ?? "manual",
    // No gravity weight on manual entry — the generator assigns it (spec §3).
    weight: null,
    estHoursPerWeek: data.estHoursPerWeek ?? 0,
    estMinutesPerDay: data.estMinutesPerDay ?? 0,
    deadline: data.deadline ?? null,
    acceptanceCriteria: data.acceptanceCriteria ?? null,
    proofType: data.proofType ?? null,
    // Spec §3 "hobbies: lighter": hobbies default to acknowledge; obligations
    // require full proof. The editor will expose the override later.
    verificationMode: data.type === "hobby" ? "acknowledge" : "full",
  };
  const task = await insertTask(env, draft);
  return Response.json({ task }, { status: 201 });
}

async function updateTask(request: Request, env: Env, id: string): Promise<Response> {
  // patchTask throws a plain Error on unknown ids — translate that to a 404
  // here so the router only ever sees HttpError for expected failures.
  if (!(await getTask(env, id))) throw new HttpError(404, "task not found");

  const parsed = patchBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  // Drop keys materialized as undefined: `patchTask` treats key presence as
  // "field provided", so only genuinely sent fields may appear here (a sent
  // null stays — it clears the column).
  const patch: Partial<Task> = {};
  for (const [field, value] of Object.entries(parsed.data)) {
    if (value !== undefined) (patch as Record<string, unknown>)[field] = value;
  }
  const task = await patchTask(env, id, patch);
  return Response.json({ task });
}

// Route -----------------------------------------------------------------------

/** Matches `/api/tasks/<id>` and captures the id (single path segment). */
const TASK_ITEM_PATH = /^\/api\/tasks\/([^/]+)$/;

/**
 * Task CRUD — every route requires a session (`requireAuth`):
 *
 * - `GET    /api/tasks`      → `200 { tasks: Task[] }`
 * - `POST   /api/tasks`      → `201 { task }` (422 on invalid body)
 * - `PATCH  /api/tasks/:id`  → `{ task }` (404 unknown id, 422 on invalid body)
 * - `DELETE /api/tasks/:id`  → `204` (idempotent: unknown ids also 204)
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleTasks(request: Request, env: Env): Promise<Response> {
  await requireAuth(contextFor(request, env));

  const url = new URL(request.url);
  const itemId = TASK_ITEM_PATH.exec(url.pathname)?.[1];

  switch (request.method) {
    case "GET":
      if (itemId === undefined) return Response.json({ tasks: await listTasks(env) });
      break;
    case "POST":
      if (itemId === undefined) return createTask(request, env);
      break;
    case "PATCH":
      if (itemId !== undefined) return updateTask(request, env, itemId);
      break;
    case "DELETE":
      if (itemId !== undefined) {
        await deleteTask(env, itemId);
        return new Response(null, { status: 204 });
      }
      break;
  }
  throw new HttpError(404, "not found");
}
