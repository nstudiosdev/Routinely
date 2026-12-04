import { z } from "zod";
import type { Env } from "../env";
import { getProfileSettings, setProfileSettings } from "../db/queries";
import {
  HttpError,
  requireAuth,
  type Context,
  type Session,
} from "../middleware/auth";

// Schemas ---------------------------------------------------------------------

/**
 * Strict zero-padded "HH:MM" on the 24-hour clock — the same shape the
 * validator and fixer parse (validate/rules.ts `toMinutes`), so a value the
 * API accepts is a value every downstream rule can read.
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
 * Body accepted by `PUT /api/settings` (Task 11): both window edges, always
 * together. Cross-field ordering is deliberately NOT enforced here — the
 * settings form keeps start before end, and an inverted window is harmless
 * server-side (validateRoutine skips the capacity rule for a window it
 * cannot order rather than inventing violations).
 */
const settingsBodySchema = z.object({
  availableHoursStart: hhmmSchema,
  availableHoursEnd: hhmmSchema,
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

/** One window edge from stored settings: a non-string reads as unset (""). */
function readEdge(settings: Record<string, unknown>, key: string): string {
  return typeof settings[key] === "string" ? (settings[key] as string) : "";
}

// Handlers --------------------------------------------------------------------

async function getSettings(env: Env, session: Session): Promise<Response> {
  const stored = await getProfileSettings(env, session.sub);
  return Response.json({
    settings: {
      availableHoursStart: readEdge(stored, "availableHoursStart"),
      availableHoursEnd: readEdge(stored, "availableHoursEnd"),
    },
  });
}

async function putSettings(
  request: Request,
  env: Env,
  session: Session,
): Promise<Response> {
  const parsed = settingsBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  // Merge, never replace: `profiles.settings` also carries future keys
  // (stated restrictions, spec §4) that this body does not know about.
  await setProfileSettings(env, session.sub, parsed.data);
  return Response.json({
    settings: {
      availableHoursStart: parsed.data.availableHoursStart,
      availableHoursEnd: parsed.data.availableHoursEnd,
    },
  });
}

// Route -----------------------------------------------------------------------

/**
 * Available-hours window (Task 11), session-protected:
 *
 * - `GET /api/settings` → `200 { settings: { availableHoursStart,
 *        availableHoursEnd } }` — "" for each edge when nothing is stored.
 * - `PUT /api/settings` `{ availableHoursStart, availableHoursEnd }` →
 *   `200 { settings }` (422 on a non-HH:MM value or a missing field) —
 *   merged into `profiles.settings`, other keys preserved.
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleSettings(
  request: Request,
  env: Env,
): Promise<Response> {
  const session = await requireAuth(contextFor(request, env));

  switch (request.method) {
    case "GET":
      return getSettings(env, session);
    case "PUT":
      return putSettings(request, env, session);
  }
  throw new HttpError(404, "not found");
}
