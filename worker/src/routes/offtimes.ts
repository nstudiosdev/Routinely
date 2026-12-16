import { z } from "zod";
import type { Env } from "../env";
import {
  deleteFixedEvent,
  insertFixedEvent,
  listFixedEvents,
  updateFixedEvent,
  type FixedEventRecord,
} from "../db/queries";
import { daysOfRecurRule, RRULE_WEEKDAY_CODES } from "../validate/rules";
import { HttpError, requireAuth, type Context } from "../middleware/auth";

// Schemas ---------------------------------------------------------------------

/**
 * Strict zero-padded "HH:MM" on the 24-hour clock — the same expression
 * `routes/settings.ts` uses (Task 4 owns that file's copy; the pattern is
 * duplicated here rather than exported so the two files stay independent).
 */
const hhmmSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'must be "HH:MM"')
  .refine(
    (value) =>
      Number(value.slice(0, 2)) <= 23 && Number(value.slice(3, 5)) <= 59,
    'must be a time between "00:00" and "23:59"',
  );

/**
 * Body accepted by `POST /api/offtimes` (plan Task 2): the full fixed event.
 * `bufferBeforeMinutes`/`bufferAfterMinutes` are optional (0 = no buffer).
 */
const createBodySchema = z.object({
  title: z.string().min(1, "title must not be empty").max(80),
  recurRule: z.string().min(1, "recurRule must not be empty"),
  startTime: hhmmSchema,
  durationMinutes: z
    .number()
    .int("durationMinutes must be an integer")
    .min(1, "durationMinutes must be at least 1"),
  bufferBeforeMinutes: z.number().int().min(0).optional(),
  bufferAfterMinutes: z.number().int().min(0).optional(),
});

/** Body accepted by `PATCH /api/offtimes/:id` — the same fields, all optional. */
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

/**
 * The days a NEW rule designates — `daysOfRecurRule`'s reading, except that a
 * BYDAY segment naming no valid weekday counts as **0 days** instead of that
 * function's fallback to "every day" (the fallback is the conservative choice
 * for collision checks on rows that already exist; for authoring it would
 * silently accept a rule that designates nothing).
 *
 * The caller rejects anything outside 1–7 days (422).
 */
function newRuleDays(recurRule: string): number[] {
  const byday = /BYDAY=([A-Za-z,]*)/i.exec(recurRule);
  if (byday !== null) {
    const namesAday = byday[1]
      .split(",")
      .some((token) => {
        // Strip an optional interval prefix ("2MO") — same shape routines.ts reads.
        const code = /^(?:-?\d+)?([A-Za-z]{2})$/.exec(token.trim())?.[1]?.toUpperCase();
        return code !== undefined && RRULE_WEEKDAY_CODES.includes(code);
      });
    if (!namesAday) return [];
  }
  return daysOfRecurRule(recurRule);
}

/**
 * The ONE recurRule validator. Exported (Task 22) so the chat route's
 * `create_offtime`/`update_offtime` tools enforce the exact same rule as
 * `POST /api/offtimes` / `PATCH /api/offtimes/:id` — no duplicated logic.
 * Throws `HttpError(422)` when the rule names no weekday (or no BYDAY at all,
 * which `daysOfRecurRule` would otherwise read as "every day").
 */
export function assertRecurRule(recurRule: string): void {
  const days = newRuleDays(recurRule);
  if (days.length < 1 || days.length > 7) {
    throw new HttpError(422, "recurRule: must name 1-7 days");
  }
}

// Handlers --------------------------------------------------------------------

async function listEvents(env: Env): Promise<Response> {
  return Response.json({ fixedEvents: await listFixedEvents(env) });
}

async function createEvent(request: Request, env: Env): Promise<Response> {
  const parsed = createBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  const data = parsed.data;
  assertRecurRule(data.recurRule);

  const fixedEvent = await insertFixedEvent(env, {
    title: data.title,
    recurRule: data.recurRule,
    startTime: data.startTime,
    durationMinutes: data.durationMinutes,
    bufferBeforeMinutes: data.bufferBeforeMinutes ?? 0,
    bufferAfterMinutes: data.bufferAfterMinutes ?? 0,
  });
  return Response.json({ fixedEvent }, { status: 201 });
}

async function updateEvent(
  request: Request,
  env: Env,
  id: string,
): Promise<Response> {
  const parsed = patchBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  // Drop keys materialized as undefined: `updateFixedEvent` treats key
  // presence as "field provided", so only genuinely sent fields may appear.
  const patch: Partial<Omit<FixedEventRecord, "id">> = {};
  for (const [field, value] of Object.entries(parsed.data)) {
    if (value !== undefined) (patch as Record<string, unknown>)[field] = value;
  }
  if (typeof patch.recurRule === "string") assertRecurRule(patch.recurRule);

  const fixedEvent = await updateFixedEvent(env, id, patch);
  if (fixedEvent === null) throw new HttpError(404, "fixed event not found");
  return Response.json({ fixedEvent });
}

async function removeEvent(env: Env, id: string): Promise<Response> {
  if (!(await deleteFixedEvent(env, id))) {
    throw new HttpError(404, "fixed event not found");
  }
  return new Response(null, { status: 204 });
}

// Route -----------------------------------------------------------------------

/** Matches `/api/offtimes/<id>` and captures the id (single path segment). */
const OFFTIMES_ITEM_PATH = /^\/api\/offtimes\/([^/]+)$/;

/**
 * Off-timings CRUD over `fixed_events` (plan Task 2, spec §3.3) — every route
 * requires a session (`requireAuth`):
 *
 * - `GET    /api/offtimes`     → `200 { fixedEvents: FixedEventRecord[] }`
 * - `POST   /api/offtimes`     → `201 { fixedEvent }` (422 on an invalid body:
 *        non-HH:MM `startTime`, `durationMinutes` < 1 / non-integer, a
 *        `recurRule` naming no day)
 * - `PATCH  /api/offtimes/:id` → `200 { fixedEvent }` (404 unknown id, 422 on
 *        an invalid body)
 * - `DELETE /api/offtimes/:id` → `204` (404 unknown id)
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleOfftimes(
  request: Request,
  env: Env,
): Promise<Response> {
  await requireAuth(contextFor(request, env));

  const url = new URL(request.url);
  const itemId = OFFTIMES_ITEM_PATH.exec(url.pathname)?.[1];

  switch (request.method) {
    case "GET":
      if (itemId === undefined) return listEvents(env);
      break;
    case "POST":
      if (itemId === undefined) return createEvent(request, env);
      break;
    case "PATCH":
      if (itemId !== undefined) return updateEvent(request, env, itemId);
      break;
    case "DELETE":
      if (itemId !== undefined) return removeEvent(env, itemId);
      break;
  }
  throw new HttpError(404, "not found");
}
