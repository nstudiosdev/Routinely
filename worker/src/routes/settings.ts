import { z } from "zod";
import type { Env } from "../env";
import { getProfileSettings, setProfileSettings } from "../db/queries";
import { DEFAULT_MODEL_ID, resolveModel } from "../ai/models";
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
export const hhmmSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'must be "HH:MM"')
  .refine(
    (value) =>
      Number(value.slice(0, 2)) <= 23 && Number(value.slice(3, 5)) <= 59,
    'must be a time between "00:00" and "23:59"',
  );

/**
 * A window END edge: 24:00 is valid and means the end of the day. Custom
 * stores 00:00-24:00 so the whole board is schedulable.
 */
export const dayEndSchema = z
  .string()
  .regex(/^\d{2}:\d{2}$/, 'must be "HH:MM"')
  .refine(
    (value) =>
      (Number(value.slice(0, 2)) <= 23 && Number(value.slice(3, 5)) <= 59) ||
      (Number(value.slice(0, 2)) === 24 && Number(value.slice(3, 5)) === 0),
    'must be a time between "00:00" and "24:00"',
  );

/**
 * Body accepted by `PUT /api/settings` (Task 11): both window edges, always
 * together. Cross-field ordering is deliberately NOT enforced here — the
 * settings form keeps start before end, and an inverted window is harmless
 * server-side (validateRoutine skips the capacity rule for a window it
 * cannot order rather than inventing violations).
 *
 * `model` is optional (Task 4): when present it is validated against the
 * `REGISTRY` allowlist (`resolveModel`, unknown → 422) and merged into
 * `profiles.settings`; when absent the stored preference is left untouched.
 */
const chronotypeSchema = z.enum(["early_bird", "night_owl", "custom"]);

const settingsBodySchema = z.object({
  availableHoursStart: hhmmSchema,
  availableHoursEnd: dayEndSchema,
  model: z.string().optional(),
  // Chronotype profile (onboarding preset). Optional so the hours-only PUT the
  // Account form sends keeps working; `null` clears a value on purpose.
  age: z.number().int().min(13).max(120).nullable().optional(),
  chronotype: chronotypeSchema.nullable().optional(),
  sleepStart: hhmmSchema.nullable().optional(),
  sleepEnd: hhmmSchema.nullable().optional(),
  peakStart: hhmmSchema.nullable().optional(),
  peakEnd: hhmmSchema.nullable().optional(),
});

/** Profile keys that are merged only when the body actually sent them. */
const PROFILE_KEYS = [
  "age",
  "chronotype",
  "sleepStart",
  "sleepEnd",
  "peakStart",
  "peakEnd",
] as const;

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

/** Stored age, or null when unset/malformed. */
function readAge(settings: Record<string, unknown>): number | null {
  const raw = settings.age;
  return typeof raw === "number" && Number.isInteger(raw) ? raw : null;
}

/** Stored chronotype, or null when unset/unknown. */
function readChronotype(settings: Record<string, unknown>): string | null {
  const raw = settings.chronotype;
  return typeof raw === "string" && chronotypeSchema.safeParse(raw).success
    ? raw
    : null;
}

/**
 * The stored model preference: a non-string reads as unset (→ default), and a
 * value the allowlist no longer holds also falls back to the default so GET
 * always answers with a registry-valid id.
 */
function readModel(settings: Record<string, unknown>): string {
  const raw = typeof settings.model === "string" ? settings.model : undefined;
  try {
    return resolveModel(raw).id;
  } catch {
    return DEFAULT_MODEL_ID;
  }
}

/** The API's settings view; every GET/PUT answer is built from it. */
function settingsView(stored: Record<string, unknown>): Record<string, unknown> {
  return {
    availableHoursStart: readEdge(stored, "availableHoursStart"),
    availableHoursEnd: readEdge(stored, "availableHoursEnd"),
    model: readModel(stored),
    age: readAge(stored),
    chronotype: readChronotype(stored),
    sleepStart: readEdge(stored, "sleepStart"),
    sleepEnd: readEdge(stored, "sleepEnd"),
    peakStart: readEdge(stored, "peakStart"),
    peakEnd: readEdge(stored, "peakEnd"),
  };
}

// Handlers --------------------------------------------------------------------

async function getSettings(env: Env, session: Session): Promise<Response> {
  const stored = await getProfileSettings(env, session.sub);
  return Response.json({ settings: settingsView(stored) });
}

async function putSettings(
  request: Request,
  env: Env,
  session: Session,
): Promise<Response> {
  const parsed = settingsBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  // Unknown model → 422 before anything is persisted (allowlist, spec §3.2).
  const { model, ...rest } = parsed.data;
  if (model !== undefined) resolveModel(model);

  // Merge, never replace: `profiles.settings` also carries future keys
  // (stated restrictions, spec §4) that this body does not know about.
  // Only keys the body actually sent join the write, so an hours-only PUT
  // preserves the stored model and profile.
  const writes: Record<string, unknown> = {
    availableHoursStart: rest.availableHoursStart,
    availableHoursEnd: rest.availableHoursEnd,
  };
  for (const key of PROFILE_KEYS) {
    if (rest[key] !== undefined) writes[key] = rest[key];
  }
  if (model !== undefined) writes.model = model;
  await setProfileSettings(env, session.sub, writes);
  const stored = await getProfileSettings(env, session.sub);
  return Response.json({ settings: settingsView(stored) });
}

// Route -----------------------------------------------------------------------

/**
 * Available-hours window (Task 11) + model preference (Task 4),
 * session-protected:
 *
 * - `GET /api/settings` → `200 { settings: { availableHoursStart,
 *        availableHoursEnd, model } }` — "" for each edge when nothing is
 *        stored; `model` defaults to `DEFAULT_MODEL_ID` when unset.
 * - `PUT /api/settings` `{ availableHoursStart, availableHoursEnd, model? }`
 *   → `200 { settings }` (422 on a non-HH:MM value, a missing field, or an
 *   unknown `model`) — merged into `profiles.settings`, other keys preserved;
 *   an hours-only body leaves the stored `model` untouched.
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
