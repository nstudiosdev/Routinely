import { z } from "zod";
import type { Env } from "../env";
import {
  GENERATION_TIMEOUT_MS,
  RateLimitedError,
  callModel,
  type ChatMessage,
  type ModelRequest,
} from "../ai/gateway";
import {
  acceptRoutine,
  getProfileSettings,
  getRoutine,
  getScheduleBlock,
  getTask,
  insertReplanFeedback,
  insertRoutine,
  insertScheduleBlocks,
  listBlockSubmissionsBetween,
  listScheduleBlocks,
  listWeekStarts,
  setBlockSubmission,
  type NewScheduleBlock,
  type ScheduleBlockRecord,
  type Task,
} from "../db/queries";
import { reflowRoutine } from "../routine/reflow";
import {
  createBlock,
  moveBlock,
  resizeBlock,
  setBlock,
  windowFromSettings,
  type DayWindow,
} from "../ai/ops";
import { runValidationLoop, type FixLoopResult } from "../validate/fixer";
import {
  MAX_DAY_OF_WEEK,
  MIN_DAY_OF_WEEK,
  validateRoutine,
  type FixedEvent,
  type ScheduleBlock,
  type UserSettings,
  type Violation,
} from "../validate/rules";
import {
  REPAIR_MESSAGE,
  buildGenerationMessages,
  parseModelOutput,
} from "../ai/prompts";
import {
  buildGenerationContext,
  toUserSettings,
  type GenerationContext,
} from "../ai/context";
import { HttpError, requireAuth, type Context, type Session } from "../middleware/auth";
import { resolveModel } from "../ai/models";

// Schemas ---------------------------------------------------------------------

/**
 * Body accepted by `POST /api/routines/generate` (and `…/regenerate`):
 * optional `{ answers?: string[] }` — the user's replies to a previous
 * `needs_questions` round (spec §4: answers feed back; at most one round) —
 * and optional `{ model?: string }`, a registry id validated against the
 * REGISTRY allowlist before anything is generated (spec §3.2). An absent
 * body is valid.
 */
const generateBodySchema = z.object({
  answers: z
    .array(z.string().min(1).max(2_000))
    .max(10)
    .optional(),
  model: z.string().optional(),
});

/** Body accepted by `POST /api/routines/:id/blocks/:blockId/unrealistic`. */
const reasonBodySchema = z.object({
  reason: z.string().min(1).max(1_000),
});

/**
 * Body accepted by `PATCH /api/routines/:id/blocks/:blockId` for a MOVE —
 * the block is re-placed by `ai/ops.ts` (snap, clamp, scan down, wrap days).
 */
const moveBodySchema = z.object({
  day: z.number().int().min(MIN_DAY_OF_WEEK).max(MAX_DAY_OF_WEEK),
  startMinutes: z.number(),
});

/**
 * Body accepted by `PATCH /api/routines/:id/blocks/:blockId` for a RESIZE —
 * at least one edge, and never a `day` (a resize stays on its current day).
 */
const resizeBodySchema = z
  .object({
    startMinutes: z.number().optional(),
    endMinutes: z.number().optional(),
  })
  .refine(
    (body) => body.startMinutes !== undefined || body.endMinutes !== undefined,
    { message: "startMinutes or endMinutes is required" },
  );

/** Body accepted by `PUT /api/routines/:id/blocks/:blockId` (detail dialog). */
const setBlockBodySchema = z.object({
  day: z.number().int().min(MIN_DAY_OF_WEEK).max(MAX_DAY_OF_WEEK),
  startMinutes: z.number().int(),
  endMinutes: z.number().int(),
});

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Body for seeding an empty board week from the template or the prior week. */
const seedWeekBodySchema = z.object({
  source: z.enum(["template", "previous"]).optional(),
});

/** Body accepted by `PUT /api/routines/:id/blocks/:blockId/submission`. */
const submissionBodySchema = z.object({
  day: z.string().regex(DAY_PATTERN, "must be YYYY-MM-DD"),
  submitted: z.boolean(),
});

/** Body accepted by `POST /api/routines/blocks` (add task at a date/time). */
const createBlockBodySchema = z.object({
  taskId: z.string().min(1),
  day: z.number().int().min(MIN_DAY_OF_WEEK).max(MAX_DAY_OF_WEEK),
  startMinutes: z.number().int(),
  endMinutes: z.number().int(),
  weekStart: z.string().regex(DAY_PATTERN, "must be YYYY-MM-DD").optional(),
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

/** Reads the (optional) JSON body; absent/empty body → `{}`. */
async function parseOptionalBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "invalid JSON body");
  }
}

/** Reads a required JSON body; malformed JSON is a client error, not a crash. */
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
 * Task 6: a client-sent model id resolved against the REGISTRY allowlist —
 * a known id → its canonical spec id, an unknown id → `HttpError(422)` thrown
 * HERE, before `performGeneration` runs (the gateway is never called).
 *
 * The default-path rule: an ABSENT `model` stays `undefined` — `ModelRequest.
 * model` is left unset so the gateway applies its own default. `resolveModel`'s
 * default id is deliberately NOT substituted for "no preference".
 */
function resolveRequestedModel(id: string | undefined): string | undefined {
  return id === undefined ? undefined : resolveModel(id).id;
}

/**
 * The ONE way this route reaches the model. `callModel` is the sanctioned
 * chokepoint; a rate-limit rejection surfaces as a clean 429 to the client —
 * never a retry storm — and any other upstream failure becomes a 502 instead
 * of an unhandled crash.
 */
async function invokeModel(req: ModelRequest, env: Env): Promise<string> {
  try {
    return await callModel(req, env);
  } catch (error) {
    if (error instanceof RateLimitedError) throw new HttpError(429, "rate_limited");
    // The gateway's own HttpError (the 502 upstream timeout) passes through
    // with its status/message intact — only non-HTTP failures map here.
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, "generation_failed");
  }
}

/**
 * The generation flow's wrapper around Task 10's bounded fixer loop — error
 * mapping identical to `invokeModel` (a rate-limit rejection from INSIDE the
 * loop surfaces as a clean 429; any other upstream failure becomes a 502) and,
 * like it, never retries: the fixer's own cap (3) is the only bound. The loop
 * runs BEFORE any persistence, so a rejection here leaves no routine row.
 * Fixer calls are generation-grade too, so the 300 s bound is threaded through.
 */
async function invokeFixLoop(
  blocks: ScheduleBlock[],
  fixed: FixedEvent[],
  tasks: Task[],
  settings: UserSettings,
  env: Env,
  model?: string,
): Promise<FixLoopResult> {
  try {
    return await runValidationLoop(
      blocks,
      fixed,
      tasks,
      settings,
      env,
      model,
      GENERATION_TIMEOUT_MS,
    );
  } catch (error) {
    if (error instanceof RateLimitedError) throw new HttpError(429, "rate_limited");
    // Same passthrough as invokeModel: the gateway timeout keeps its 502.
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, "generation_failed");
  }
}

// Generation flow -------------------------------------------------------------
// The context assembly (the five reads + the snapshot) was extracted VERBATIM
// into `ai/context.ts` in plan Task 8 — `buildGenerationContext` returns the
// same rows in the same order, so this flow (and its tests) behave identically.

/** 'HH:MM' → minutes since midnight; null when unparseable. 24:00 → 1440. */
function blockMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours === 24 && minutes === 0) return 24 * 60;
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Minutes since midnight → zero-padded 'HH:MM'. */
function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Task 22 (live 2026-12-11): the fixer's bounded 3 rounds can fail, and an
 * out-of-bounds draft was persisted anyway (v1 carried 04:30–06:30 and
 * 23:00–23:30 blocks the grid cannot render). This sanitizer runs AFTER the
 * fixer and BEFORE persistence, so every persisted block always satisfies
 * `window.start <= start < end <= window.end`:
 *
 *  - an out-of-bounds block whose duration fits is CLAMPED into the window
 *    (start pushed to the window start, or end pulled back to the window end);
 *  - a block whose duration cannot fit the window at all is DROPPED;
 *  - every adjustment appends a `bounds` residual entry naming the original
 *    and final times, so the degradation is surfaced, never silent.
 */
function sanitizeBlockBounds(
  blocks: NewScheduleBlock[],
  window: DayWindow,
): {
  blocks: NewScheduleBlock[];
  adjustments: Violation[];
} {
  const windowMinutes = window.end - window.start;
  const windowStartHHMM = formatMinutes(window.start);
  const windowEndHHMM = formatMinutes(window.end);
  const kept: NewScheduleBlock[] = [];
  const adjustments: Violation[] = [];

  for (const block of blocks) {
    const start = blockMinutes(block.start);
    const end = blockMinutes(block.end);
    const original = `${block.start}–${block.end}`;

    // Malformed or inverted times cannot be placed on the grid at all.
    if (start === null || end === null || end <= start) {
      adjustments.push({
        rule: "bounds",
        blockId: block.id,
        message: `Block ${original} on day ${block.day} has no valid duration; dropped`,
      });
      continue;
    }
    if (start >= window.start && end <= window.end) {
      kept.push(block);
      continue;
    }

    const duration = end - start;
    if (duration > windowMinutes) {
      adjustments.push({
        rule: "bounds",
        blockId: block.id,
        message: `Block ${original} on day ${block.day} lies outside ${windowStartHHMM}–${windowEndHHMM}; dropped (${duration} min does not fit the ${windowMinutes} min window)`,
      });
      continue;
    }

    let clampedStart = start;
    let clampedEnd = end;
    if (clampedStart < window.start) {
      clampedStart = window.start;
      clampedEnd = window.start + duration;
    }
    if (clampedEnd > window.end) {
      clampedEnd = window.end;
      clampedStart = window.end - duration;
    }
    const moved = `${formatMinutes(clampedStart)}–${formatMinutes(clampedEnd)}`;
    adjustments.push({
      rule: "bounds",
      blockId: block.id,
      message: `Block ${original} on day ${block.day} lies outside ${windowStartHHMM}–${windowEndHHMM}; moved to ${moved}`,
    });
    kept.push({
      ...block,
      start: formatMinutes(clampedStart),
      end: formatMinutes(clampedEnd),
    });
  }

  // Exact duplicates (same task/day/start/end) are never meaningful — models
  // repeat a block and the fixer can leave them stacked. Keep the first.
  const seen = new Set<string>();
  const deduped: NewScheduleBlock[] = [];
  for (const block of kept) {
    const key = `${block.taskId}:${block.day}:${block.start}:${block.end}`;
    if (seen.has(key)) {
      adjustments.push({
        rule: "overlap",
        blockId: block.id,
        message: `Block ${block.start}–${block.end} on day ${block.day} duplicates an earlier block; dropped`,
      });
      continue;
    }
    seen.add(key);
    deduped.push(block);
  }

  // No two blocks may share time on the same day: a draft with overlaps is
  // never persisted. Blocks are sorted by start; any block starting before the
  // previous one ends is dropped with a residual entry.
  const byDay = new Map<number, NewScheduleBlock[]>();
  for (const block of deduped) {
    const list = byDay.get(block.day) ?? [];
    list.push(block);
    byDay.set(block.day, list);
  }
  const nonOverlapping: NewScheduleBlock[] = [];
  for (const [day, list] of byDay) {
    list.sort((a, b) => (blockMinutes(a.start) ?? 0) - (blockMinutes(b.start) ?? 0));
    let lastEnd = -1;
    for (const block of list) {
      const start = blockMinutes(block.start) ?? 0;
      const end = blockMinutes(block.end) ?? 0;
      if (start < lastEnd) {
        adjustments.push({
          rule: "overlap",
          blockId: block.id,
          message: `Block ${block.start}–${block.end} on day ${day} overlaps another block; dropped`,
        });
        continue;
      }
      lastEnd = end;
      nonOverlapping.push(block);
    }
  }

  return { blocks: nonOverlapping, adjustments };
}

interface GenerationOptions {
  answers: string[];
  /** Set when regenerating from an existing routine (traceability). */
  regeneratedFrom?: string;
  /**
   * Client-selected registry id (already validated by `resolveRequestedModel`);
   * `undefined` = no preference — the `ModelRequest.model` field then stays
   * `undefined` and the gateway applies its own default.
   */
  model?: string;
}

/**
 * Options for the exported `regenerateRoutine` service function: the chat
 * route's tools call it directly (no synthetic-Request re-entry), so the
 * request-body parsing lives in the route handler below, not here.
 */
export interface RegenerateOptions {
  answers: string[];
  /** Client-selected registry id (`undefined` = no preference). */
  model?: string;
}

/**
 * The centerpiece flow (spec §4): gather context → ONE sufficiency/generation
 * prompt through the gateway → parse defensively → at most ONE repair re-call
 * → either `needs_questions` (no routine row) or a `draft` version whose
 * blocks pass through validation and — when they violate — the bounded fixer
 * loop (spec §6, hard cap 3) BEFORE anything is persisted. The response
 * surfaces `violations`, the fixer's `iterations` and its `residual`.
 *
 * Exported for the chat `generate_routine` tool (Task 16): "make me a new
 * routine" must run the SAME entry as `POST /api/routines/generate` — no
 * second implementation of the generation/persistence rules.
 */
export async function performGeneration(
  env: Env,
  session: Session,
  options: GenerationOptions,
): Promise<Response> {
  // Extracted context assembly (ai/context.ts) — same five reads, same
  // mappings, same snapshot; only `answers` stays request-scoped here.
  const built = await buildGenerationContext(env, session);
  const {
    tasks,
    documents,
    fixedEventRows: fixedRows,
    settings,
    feedback,
    weekdayFixedEvents: fixedEvents,
  } = built;
  const context: GenerationContext = { ...built, answers: options.answers };

  const taskIds = new Set(tasks.map((task) => task.id));
  const messages = buildGenerationMessages(context);

  let raw = await invokeModel(
    { messages, model: options.model, timeoutMs: GENERATION_TIMEOUT_MS },
    env,
  );
  let outcome = parseModelOutput(raw, taskIds);
  if (outcome === null) {
    // Exactly one bounded repair re-call, then stop — never a retry loop.
    const repair: ChatMessage[] = [
      ...messages,
      { role: "user", content: REPAIR_MESSAGE },
    ];
    raw = await invokeModel(
      { messages: repair, model: options.model, timeoutMs: GENERATION_TIMEOUT_MS },
      env,
    );
    outcome = parseModelOutput(raw, taskIds);
    if (outcome === null) throw new HttpError(422, "generation_failed");
  }

  if (outcome.kind === "questions") {
    // Sufficiency check failed → NO routine row (Task 8 brief; spec §4).
    // Shape mirrors the draft response (no fixer ran, hence 0 / []).
    return Response.json({
      routineId: null,
      version: null,
      status: "needs_questions",
      questions: outcome.questions,
      violations: [],
      iterations: 0,
      residual: [],
    });
  }

  // Persistent ids are assigned BEFORE validation: the fixer moves/drops
  // blocks by these ids, and the exact (repaired) set below is what gets
  // persisted — no ids are regenerated between validating and inserting.
  const draftBlocks: NewScheduleBlock[] = outcome.blocks.map((block) => ({
    id: crypto.randomUUID(),
    taskId: block.taskId,
    day: block.day,
    start: block.start,
    end: block.end,
    kind: block.kind,
  }));

  // Deterministic validation (Task 9's module) — no LLM, pure. A violating
  // draft is repaired by the bounded fixer loop (Task 10, spec §6: HARD CAP 3,
  // single model path, no internal retry) BEFORE anything is persisted, so a
  // rejection mid-loop leaves no partial routine row (spec §4: schema
  // validation → invalid → validation loop). Draft-only semantics unchanged:
  // repair output flows through the exact same insert path as a clean draft.
  const userSettings = toUserSettings(settings);
  let iterations = 0;
  let residual: Violation[] = validateRoutine(
    draftBlocks,
    fixedEvents,
    tasks,
    userSettings,
  );
  let finalBlocks: NewScheduleBlock[] = draftBlocks;
  if (residual.length > 0) {
    const fix = await invokeFixLoop(
      draftBlocks,
      fixedEvents,
      tasks,
      userSettings,
      env,
      options.model,
    );
    iterations = fix.iterations;
    residual = fix.residual;
    finalBlocks = fix.blocks.map((block) => {
      // Unreachable: the zod gate guarantees a non-null taskId and the fixer
      // never edits one. Fail closed rather than persist a malformed row.
      if (block.taskId === null) throw new HttpError(422, "generation_failed");
      return {
        id: block.id,
        taskId: block.taskId,
        day: block.day,
        start: block.start,
        end: block.end,
        kind: block.kind,
      };
    });
  }

  // Task 22: a draft that survived the fixer can still be OUT OF BOUNDS — the
  // rule engine has no bounds rule, so the model's 04:30 blocks were "clean"
  // and got persisted. Sanitize unconditionally (a clean draft has no bounds
  // entries, so nothing changes) and surface every adjustment as residual.
  const sanitized = sanitizeBlockBounds(finalBlocks, windowFromSettings(settings));
  finalBlocks = sanitized.blocks;
  if (sanitized.adjustments.length > 0) {
    residual = [...residual, ...sanitized.adjustments];
  }

  // Persist a DRAFT version — nothing becomes `active` without explicit Accept.
  const routine = await insertRoutine(env, {
    status: "draft",
    generatedFrom: {
      answers: options.answers,
      taskIds: tasks.map((task) => task.id),
      documentCount: documents.length,
      fixedEventCount: fixedRows.length,
      replanFeedbackCount: feedback.length,
      ...(options.regeneratedFrom !== undefined && {
        regeneratedFrom: options.regeneratedFrom,
      }),
    },
  });

  await insertScheduleBlocks(env, routine.id, finalBlocks);

  return Response.json({
    routineId: routine.id,
    version: routine.version,
    status: "draft",
    // Task 24: the client treats this response as grid truth (client Task 23),
    // so the blocks are returned in the GET-latest shape — `start`/`end` in
    // MINUTES. The persisted rows above stay HH:MM; only the response converts.
    blocks: finalBlocks.map(toGeneratedBlockView),
    // `violations` keeps its Task 8 meaning (the returned routine's current
    // violations); `residual` is what the fixer could NOT repair (spec §6 —
    // surfaced, never silently accepted). After the loop both describe the
    // same validation result, and when the draft was clean both are [].
    violations: residual,
    iterations,
    residual,
  });
}

// Handlers --------------------------------------------------------------------

async function generateRoutine(
  request: Request,
  env: Env,
  session: Session,
): Promise<Response> {
  const parsed = generateBodySchema.safeParse(await parseOptionalBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  // Unknown model → 422 here, BEFORE performGeneration (gateway never called).
  const model = resolveRequestedModel(parsed.data.model);
  return performGeneration(env, session, {
    answers: parsed.data.answers ?? [],
    model,
  });
}

/**
 * Regenerates a routine as a new version (new row via the normal MAX+1 insert
 * path; the old row is never mutated). Exported so the chat route's
 * `regenerate_routine` tool calls the SAME code path as
 * `POST /api/routines/:id/regenerate` directly — no synthetic-Request
 * re-entry, same session, same responses.
 */
export async function regenerateRoutine(
  env: Env,
  session: Session,
  routineId: string,
  options: RegenerateOptions,
): Promise<Response> {
  // Unknown id → 404 before anything is generated.
  const existing = await getRoutine(env, routineId);
  if (existing === null) throw new HttpError(404, "routine not found");

  // New version via the normal insert path (MAX(version)+1); the old row is
  // never mutated — it stays readable (spec §4: regenerations never destroy
  // history).
  return performGeneration(env, session, {
    answers: options.answers,
    model: options.model,
    regeneratedFrom: existing.id,
  });
}

/**
 * Parses the `POST /api/routines/:id/regenerate` body, then delegates to the
 * exported `regenerateRoutine` service function.
 */
async function handleRegenerateRequest(
  request: Request,
  env: Env,
  session: Session,
  routineId: string,
): Promise<Response> {
  const parsed = generateBodySchema.safeParse(await parseOptionalBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  // Same rule as generate: unknown model → 422 before any model call.
  const model = resolveRequestedModel(parsed.data.model);
  return regenerateRoutine(env, session, routineId, {
    answers: parsed.data.answers ?? [],
    model,
  });
}

export async function acceptVersion(env: Env, routineId: string): Promise<Response> {
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  // Explicit Accept is the ONLY transition into `active`; the previously
  // active version atomically becomes `superseded` (doubles as rollback).
  await acceptRoutine(env, routineId);
  return new Response(null, { status: 204 });
}

async function markUnrealistic(
  request: Request,
  env: Env,
  routineId: string,
  blockId: string,
): Promise<Response> {
  // Precedence: unknown routine → unknown/foreign block → invalid body.
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  const block = await getScheduleBlock(env, blockId);
  if (block === null || block.routineId !== routineId) {
    throw new HttpError(404, "block not found");
  }
  const parsed = reasonBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));

  // Stored now, consumed by the NEXT generation prompt (spec §3 invariant).
  await insertReplanFeedback(env, { blockId, reason: parsed.data.reason });
  return new Response(null, { status: 202 });
}

// Routine read + block save (Next.js client Task 1) ---------------------------

/** 'HH:MM' → minutes since midnight (stored rows are HH:MM by construction). */
function hhmmToMinutes(hhmm: string, allowEndOfDay = false): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (match === null) throw new HttpError(500, "stored block has an invalid time");
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  // A block may END at midnight ("24:00" → 1440), but never START there.
  if (allowEndOfDay && hours === 24 && minutes === 0) return 24 * 60;
  if (hours > 23 || minutes > 59) {
    throw new HttpError(500, "stored block has an invalid time");
  }
  return hours * 60 + minutes;
}

/**
 * Client-facing block shape: same field names as generate's `blocks`, but
 * `start`/`end` are minutes from midnight (what the Routine grid renders).
 */
interface RoutineBlockView {
  id: string;
  taskId: string | null;
  /** 0 = Sunday … 6 = Saturday (day_of_week). */
  day: number;
  /** Minutes from midnight. */
  start: number;
  /** Minutes from midnight. */
  end: number;
  kind: "fixed" | "flexible";
}

function toBlockView(row: ScheduleBlockRecord): RoutineBlockView {
  return {
    id: row.id,
    taskId: row.taskId,
    day: row.day,
    start: hhmmToMinutes(row.start),
    end: hhmmToMinutes(row.end, true),
    kind: row.kind,
  };
}

/**
 * Task 24 — ONE block shape: `performGeneration` (generate AND regenerate) maps
 * its persisted draft blocks through the SAME minutes conversion `toBlockView`
 * uses, so every client-facing response speaks minutes from midnight. The
 * persisted rows stay HH:MM; this is the response shape only.
 */
function toGeneratedBlockView(block: NewScheduleBlock): RoutineBlockView {
  return {
    id: block.id,
    taskId: block.taskId,
    day: block.day,
    start: hhmmToMinutes(block.start),
    end: hhmmToMinutes(block.end, true),
    kind: block.kind,
  };
}

/**
 * Copies the routine template into an empty week. Used only for the CURRENT
 * board week (new/future weeks stay empty until explicitly seeded).
 */
async function materializeWeek(
  env: Env,
  routineId: string,
  weekStart: string,
): Promise<ScheduleBlockRecord[]> {
  const existing = await listScheduleBlocks(env, routineId, weekStart);
  if (existing.length > 0) return existing;
  const template = await listScheduleBlocks(env, routineId);
  if (template.length === 0) return [];
  await insertScheduleBlocks(
    env,
    routineId,
    template.map((block) => ({
      id: crypto.randomUUID(),
      taskId: block.taskId,
      day: block.day,
      start: block.start,
      end: block.end,
      kind: block.kind,
      weekStart,
    })),
  );
  return listScheduleBlocks(env, routineId, weekStart);
}

/**
 * `POST /api/routines/:id/weeks/:weekStart/seed` `{ source?: 'template' |
 * 'previous' }` — fills an EMPTY week explicitly. `template` copies the
 * routine's base plan; `previous` copies the week seven days earlier (falling
 * back to the template when that week is empty). Idempotent: a week that
 * already has blocks is returned untouched.
 */
async function seedWeekRoute(
  request: Request,
  env: Env,
  routineId: string,
  weekStart: string,
): Promise<Response> {
  if (!DAY_PATTERN.test(weekStart)) {
    throw new HttpError(422, "weekStart: must be YYYY-MM-DD");
  }
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  const existing = await listScheduleBlocks(env, routineId, weekStart);
  if (existing.length > 0) {
    return Response.json({ blocks: existing.map(toBlockView) });
  }
  const parsed = seedWeekBodySchema.safeParse(await parseOptionalBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  const source = parsed.data.source ?? "template";

  let sourceBlocks = await listScheduleBlocks(env, routineId);
  if (source === "previous") {
    const previous = new Date(`${weekStart}T00:00:00Z`);
    previous.setUTCDate(previous.getUTCDate() - 7);
    const previousStart = previous.toISOString().slice(0, 10);
    const previousBlocks = await listScheduleBlocks(env, routineId, previousStart);
    if (previousBlocks.length > 0) sourceBlocks = previousBlocks;
  }
  if (sourceBlocks.length === 0) {
    return Response.json({ blocks: [] });
  }
  await insertScheduleBlocks(
    env,
    routineId,
    sourceBlocks.map((block) => ({
      id: crypto.randomUUID(),
      taskId: block.taskId,
      day: block.day,
      start: block.start,
      end: block.end,
      kind: block.kind,
      weekStart,
    })),
  );
  const blocks = await listScheduleBlocks(env, routineId, weekStart);
  return Response.json({ blocks: blocks.map(toBlockView) }, { status: 201 });
}

/**
 * `GET /api/routines/latest` → the highest-version routine with its blocks in
 * grid (minutes) shape. `?week_start=YYYY-MM-DD` returns that week's private
 * block copies (possibly none — a new week starts empty); without it, the
 * weekly template is returned. No routine yet → `200 { status: 'none',
 * blocks: [] }` (empty state, NOT 404 — the grid renders its Generate CTA).
 */
async function getLatestRoutine(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const weekStart = url.searchParams.get("week_start");
  const seed = url.searchParams.get("seed");
  if (weekStart !== null && !DAY_PATTERN.test(weekStart)) {
    throw new HttpError(422, "week_start: must be YYYY-MM-DD");
  }
  // Same narrow latest-version lookup style as `routes/chat.ts`.
  const row = await env.DB.prepare(
    "SELECT id, version, status FROM routines ORDER BY version DESC LIMIT 1",
  )
    .first<{ id: string; version: number; status: string }>();
  if (row === null) {
    return Response.json({ routineId: null, version: null, status: "none", blocks: [] });
  }
  let blocks =
    weekStart === null
      ? await listScheduleBlocks(env, row.id)
      : await listScheduleBlocks(env, row.id, weekStart);
  // The current board week is allowed to auto-fill from the routine template;
  // future weeks stay empty until the user seeds them. `seed=template` is sent
  // only by the client when it is looking at today's window.
  if (weekStart !== null && seed === "template" && blocks.length === 0) {
    blocks = await materializeWeek(env, row.id, weekStart);
  }
  return Response.json({
    routineId: row.id,
    version: row.version,
    status: row.status,
    blocks: blocks.map(toBlockView),
  });
}

/**
 * `POST /api/routines/apply-window` — re-place the latest routine's blocks
 * into the user's current rhythm window. No model call: this is the
 * deterministic counterpart to a preset save, so changing wake/sleep hours
 * immediately moves offending blocks instead of leaving them inside sleep.
 * No routine yet → `200 { applied: false, reason: 'no_routine' }`.
 */
async function applyWindow(env: Env, session: Session): Promise<Response> {
  const row = await env.DB.prepare(
    "SELECT id FROM routines ORDER BY version DESC LIMIT 1",
  ).first<{ id: string }>();
  if (row === null) {
    return Response.json({
      applied: false,
      reason: "no_routine",
      moved: 0,
      kept: 0,
      unplaced: 0,
    });
  }
  const settings = await getProfileSettings(env, session.sub);
  const weeks = await listWeekStarts(env, row.id);
  if (weeks.length === 0) {
    return Response.json({
      applied: false,
      reason: "no_routine",
      moved: 0,
      kept: 0,
      unplaced: 0,
    });
  }
  // Every week bucket (template + materialised weeks) reflows independently,
  // so a profile change never leaves a week showing blocks inside sleep.
  let moved = 0;
  let kept = 0;
  let unplaced = 0;
  for (const week of weeks) {
    const result = await reflowRoutine(env, row.id, settings, week);
    moved += result.moved;
    kept += result.kept;
    unplaced += result.unplaced;
  }
  return Response.json({ applied: true, moved, kept, unplaced });
}

/**
 * `PATCH /api/routines/:id/blocks/:blockId` — persists one human grid edit.
 * A body carrying `day` is a MOVE (`{ day, startMinutes }`); without `day`,
 * a RESIZE (`{ startMinutes?, endMinutes? }`, at least one). Anything else →
 * 422. The rules themselves live in `ai/ops.ts` — never reimplemented here —
 * and the response carries the FULL row re-read after the ops write.
 * Precedence: unknown routine → unknown/foreign block → invalid body.
 */
async function patchBlock(
  request: Request,
  env: Env,
  session: Session,
  routineId: string,
  blockId: string,
): Promise<Response> {
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  const block = await getScheduleBlock(env, blockId);
  if (block === null || block.routineId !== routineId) {
    throw new HttpError(404, "block not found");
  }
  const window = windowFromSettings(await getProfileSettings(env, session.sub));
  const raw: unknown = await parseBody(request);
  if (typeof raw === "object" && raw !== null && "day" in raw) {
    const parsed = moveBodySchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
    await moveBlock(env, blockId, parsed.data.day, parsed.data.startMinutes, window);
  } else {
    const parsed = resizeBodySchema.safeParse(raw);
    if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
    await resizeBlock(env, blockId, parsed.data.startMinutes, parsed.data.endMinutes, window);
  }
  // Fresh re-read after the ops write (the move/resize may have scanned to a
  // different slot or day than the request named). Scope it to the block's own
  // week so a template row and its week copies never mix.
  const blocks = await listScheduleBlocks(env, routineId, block.weekStart);
  const updated = blocks.find((row) => row.id === blockId);
  if (updated === undefined) throw new HttpError(404, "block not found");
  return Response.json({ block: toBlockView(updated) });
}

/**
 * `PUT /api/routines/:id/blocks/:blockId` `{ day, startMinutes, endMinutes }`
 * — exact placement from the block detail dialog. Minute precision (no 15-min
 * snap), but the window, no-overlap and duration rules still apply.
 */
async function putBlock(
  request: Request,
  env: Env,
  session: Session,
  routineId: string,
  blockId: string,
): Promise<Response> {
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  const block = await getScheduleBlock(env, blockId);
  if (block === null || block.routineId !== routineId) {
    throw new HttpError(404, "block not found");
  }
  const parsed = setBlockBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  const window = windowFromSettings(await getProfileSettings(env, session.sub));
  await setBlock(
    env,
    blockId,
    parsed.data.day,
    parsed.data.startMinutes,
    parsed.data.endMinutes,
    window,
  );
  const blocks = await listScheduleBlocks(env, routineId, block.weekStart);
  const updated = blocks.find((row) => row.id === blockId);
  if (updated === undefined) throw new HttpError(404, "block not found");
  return Response.json({ block: toBlockView(updated) });
}

/**
 * `GET /api/routines/submissions?from=YYYY-MM-DD&to=YYYY-MM-DD` — the
 * per-occurrence submission rows the week grid needs in one read.
 */
async function getSubmissions(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (
    from === null ||
    to === null ||
    !DAY_PATTERN.test(from) ||
    !DAY_PATTERN.test(to) ||
    from > to
  ) {
    throw new HttpError(422, "from/to: must be YYYY-MM-DD with from <= to");
  }
  const submissions = await listBlockSubmissionsBetween(env, from, to);
  return Response.json({ submissions });
}

/**
 * `PUT /api/routines/:id/blocks/:blockId/submission` `{ day, submitted }` —
 * marks one block occurrence done (green) or clears it. `day` is the calendar
 * date of that occurrence, not the weekly template day.
 */
async function putSubmission(
  request: Request,
  env: Env,
  routineId: string,
  blockId: string,
): Promise<Response> {
  if ((await getRoutine(env, routineId)) === null) {
    throw new HttpError(404, "routine not found");
  }
  const block = await getScheduleBlock(env, blockId);
  if (block === null || block.routineId !== routineId) {
    throw new HttpError(404, "block not found");
  }
  const parsed = submissionBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  await setBlockSubmission(
    env,
    blockId,
    parsed.data.day,
    parsed.data.submitted,
  );
  return Response.json({
    submission: parsed.data.submitted
      ? { blockId, day: parsed.data.day }
      : null,
  });
}

/**
 * `POST /api/routines/blocks` `{ taskId, day, startMinutes, endMinutes }` —
 * creates one manual block for a task at the time the user entered. When no
 * routine exists yet, a draft version is created first so the block has a home.
 */
async function createBlockRoute(
  request: Request,
  env: Env,
  session: Session,
): Promise<Response> {
  const parsed = createBlockBodySchema.safeParse(await parseBody(request));
  if (!parsed.success) throw new HttpError(422, validationMessage(parsed.error));
  if ((await getTask(env, parsed.data.taskId)) === null) {
    throw new HttpError(404, "task not found");
  }
  let routine = await env.DB.prepare(
    "SELECT id, version FROM routines ORDER BY version DESC LIMIT 1",
  ).first<{ id: string; version: number }>();
  if (routine === null) {
    const created = await insertRoutine(env, {
      generatedFrom: { source: "manual-block" },
    });
    routine = { id: created.id, version: created.version };
  }
  const window = windowFromSettings(await getProfileSettings(env, session.sub));
  const weekStart = parsed.data.weekStart ?? null;
  const block = await createBlock(
    env,
    routine.id,
    parsed.data.taskId,
    parsed.data.day,
    parsed.data.startMinutes,
    parsed.data.endMinutes,
    window,
    weekStart,
  );
  return Response.json(
    { routineId: routine.id, version: routine.version, block: toBlockView(block) },
    { status: 201 },
  );
}

// Route -----------------------------------------------------------------------

/** Matches `/api/routines…` so the router can hand all four endpoints over. */
export const ROUTINES_PATH = /^\/api\/routines(\/|$)/;

const GENERATE_PATH = /^\/api\/routines\/generate$/;
const APPLY_WINDOW_PATH = /^\/api\/routines\/apply-window$/;
const SUBMISSIONS_PATH = /^\/api\/routines\/submissions$/;
const BLOCK_CREATE_PATH = /^\/api\/routines\/blocks$/;
const WEEK_SEED_PATH = /^\/api\/routines\/([^/]+)\/weeks\/([^/]+)\/seed$/;
const LATEST_PATH = /^\/api\/routines\/latest$/;
const SUBMISSION_PUT_PATH =
  /^\/api\/routines\/([^/]+)\/blocks\/([^/]+)\/submission$/;
const BLOCK_PATCH_PATH = /^\/api\/routines\/([^/]+)\/blocks\/([^/]+)$/;
const REGENERATE_PATH = /^\/api\/routines\/([^/]+)\/regenerate$/;
const ACCEPT_PATH = /^\/api\/routines\/([^/]+)\/accept$/;
const UNREALISTIC_PATH =
  /^\/api\/routines\/([^/]+)\/blocks\/([^/]+)\/unrealistic$/;

/**
 * Routine generation + versioning (Task 8), all session-protected:
 *
 * - `POST /api/routines/generate`
 *   → `200 { routineId, version, status: 'draft', blocks, violations,
 *          iterations, residual }` or
 *   `200 { routineId: null, version: null, status: 'needs_questions',
 *          questions, violations: [], iterations: 0, residual: [] }`
 *   A violating draft is repaired by the bounded fixer (spec §6, hard cap 3
 *   model calls) before anything is persisted; `residual` is what the fixer
 *   could not repair.
 *   (422 `generation_failed` after the single bounded repair, 429
 *   `rate_limited` — including mid-fix-loop — , 502 `generation_failed` on
 *   upstream failure).
 * - `POST /api/routines/:id/regenerate` → same shape; new version = MAX+1,
 *   old routine row untouched (404 unknown id).
 * - `POST /api/routines/:id/accept` → `204`; version becomes `active`, any
 *   previous `active` version atomically becomes `superseded` (404 unknown id).
 * - `POST /api/routines/:id/blocks/:blockId/unrealistic` `{ reason }` → `202`
 *   (404 unknown routine/block, 422 invalid reason) — inserts the
 *   `replan_feedback` row consumed by the next generation.
 * - `GET /api/routines/latest` → `200 { routineId, version, status, blocks }`
 *   with `start`/`end` in minutes from midnight (same field names as
 *   generate's `blocks`); no routine yet → `200 { routineId: null,
 *   version: null, status: 'none', blocks: [] }`.
 * - `PATCH /api/routines/:id/blocks/:blockId` `{ day, startMinutes }` →
 *   move, `{ startMinutes?, endMinutes? }` (at least one, no `day`) → resize
 *   (422 otherwise); → `200 { block }` with the full row re-read after the
 *   ops write (404 unknown routine / unknown or foreign block; an ops 422
 *   such as "no open slot this week" propagates).
 *
 * Day numbers are 0 = Sunday … 6 = Saturday (validate/rules.ts constants).
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleRoutines(request: Request, env: Env): Promise<Response> {
  const session = await requireAuth(contextFor(request, env));

  const { pathname } = new URL(request.url);
  if (request.method === "GET" && SUBMISSIONS_PATH.test(pathname)) {
    return getSubmissions(request, env);
  }
  if (request.method === "GET" && LATEST_PATH.test(pathname)) {
    return getLatestRoutine(request, env);
  }
  if (request.method === "PATCH") {
    const blockPatch = BLOCK_PATCH_PATH.exec(pathname);
    if (blockPatch !== null) {
      return patchBlock(request, env, session, blockPatch[1], blockPatch[2]);
    }
  }
  if (request.method === "PUT") {
    const submissionPut = SUBMISSION_PUT_PATH.exec(pathname);
    if (submissionPut !== null) {
      return putSubmission(request, env, submissionPut[1], submissionPut[2]);
    }
    const blockPut = BLOCK_PATCH_PATH.exec(pathname);
    if (blockPut !== null) {
      return putBlock(request, env, session, blockPut[1], blockPut[2]);
    }
  }
  if (request.method === "POST") {
    if (BLOCK_CREATE_PATH.test(pathname)) {
      return createBlockRoute(request, env, session);
    }
    const weekSeed = WEEK_SEED_PATH.exec(pathname);
    if (weekSeed !== null) {
      return seedWeekRoute(request, env, weekSeed[1], weekSeed[2]);
    }
    if (GENERATE_PATH.test(pathname)) return generateRoutine(request, env, session);
    if (APPLY_WINDOW_PATH.test(pathname)) return applyWindow(env, session);

    const regenerateId = REGENERATE_PATH.exec(pathname)?.[1];
    if (regenerateId !== undefined) {
      return handleRegenerateRequest(request, env, session, regenerateId);
    }

    const acceptId = ACCEPT_PATH.exec(pathname)?.[1];
    if (acceptId !== undefined) return acceptVersion(env, acceptId);

    const unrealistic = UNREALISTIC_PATH.exec(pathname);
    if (unrealistic !== null) {
      return markUnrealistic(request, env, unrealistic[1], unrealistic[2]);
    }
  }
  throw new HttpError(404, "not found");
}
