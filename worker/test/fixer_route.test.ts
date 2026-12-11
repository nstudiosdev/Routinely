import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { callModel, RateLimitedError, type ModelRequest } from "../src/ai/gateway";
import { MAX_FIX_ITERATIONS } from "../src/validate/fixer";
import type { Env } from "../src/env";

// Task 10b — the generation route must auto-run the bounded fixer loop
// (spec §4: "validation loop (§6)" wired, not inert). The loop itself is
// unit-tested in fixer.test.ts; these three tests prove the CAP, the 429
// mapping and the draft-only persistence hold END-TO-END through the route.
//
// The gateway is mocked — never real NIM (Task 8/10 discipline). Only the
// MODEL REPLIES are scripted; the real fixer and the real route both run.
vi.mock("../src/ai/gateway", () => ({
  callModel: vi.fn(),
  RateLimitedError: class RateLimitedError extends Error {},
  // Task 19: the generation flow imports the shared bound from this module.
  GENERATION_TIMEOUT_MS: 300_000,
}));
const callModelMock = vi.mocked(callModel);

// Migrations are injected as a test-only binding by vitest.config.ts — same
// pattern as generate.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface PostResult {
  status: number;
  body: Record<string, unknown>;
}

async function post(
  path: string,
  options: { body?: string; headers?: Record<string, string> } = {},
): Promise<PostResult> {
  const response = await SELF.fetch(url(path), {
    method: "POST",
    headers: options.headers ?? jsonHeaders(),
    ...(options.body !== undefined && { body: options.body }),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function createTask(title: string): Promise<string> {
  const created = await post("/api/tasks", {
    body: JSON.stringify({ title, type: "obligation" }),
  });
  expect(created.status).toBe(201);
  return (created.body.task as { id: string }).id;
}

/** A clean single-block draft — the fixer loop must not run for it. */
function cleanDraft(taskId: string): string {
  return JSON.stringify({
    blocks: [{ taskId, day: 1, start: "09:00", end: "10:00", kind: "flexible" }],
  });
}

/**
 * A violating draft: two overlapping blocks → exactly one deterministic
 * `overlap` violation (same fixture as generate.test.ts's Task 9 proof).
 */
function overlappingDraft(taskId: string): string {
  return JSON.stringify({
    blocks: [
      { taskId, day: 1, start: "09:00", end: "11:00", kind: "flexible" },
      { taskId, day: 1, start: "10:00", end: "12:00", kind: "flexible" },
    ],
  });
}

async function countRows(
  table: "routines" | "schedule_blocks",
): Promise<number> {
  const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table}`).first<{
    n: number;
  }>();
  return row?.n ?? 0;
}

interface RoutineRow {
  id: string;
  version: number;
  status: string;
}

async function getRoutineRow(id: string): Promise<RoutineRow | null> {
  return env.DB.prepare("SELECT id, version, status FROM routines WHERE id = ?")
    .bind(id)
    .first<RoutineRow>();
}

// Fixer-prompt helpers ----------------------------------------------------------
//
// The fixer moves blocks by their server-generated UUIDs, so the mocked
// model can only learn them from the prompt it receives: the `<context>`
// snapshot carries `currentBlocks` (the generation prompt never has that
// key — its snapshot uses `tasks`/`documentFacts`/`userSettings`/…).

interface SnapshotBlock {
  id: string;
  day: number;
  start: string;
  end: string;
  kind: string;
}

interface FixerSnapshot {
  currentBlocks: SnapshotBlock[];
  violations: { rule: string; blockId: string; message: string }[];
}

/** Reads the `<context>` JSON snapshot out of a fixer prompt. */
function fixerSnapshot(request: ModelRequest): FixerSnapshot {
  const user = [...request.messages].reverse().find((m) => m.role === "user");
  expect(user).toBeDefined();
  const match = /<context>([\s\S]*?)<\/context>/.exec(user!.content);
  expect(match).not.toBeNull();
  return JSON.parse(match![1]) as FixerSnapshot;
}

/**
 * A fixer reply that retargets the LAST current block to `start`–`end`.
 * `12:00`–`14:00` converges (clears the overlap); `10:30`–`12:00` keeps
 * overlapping the `09:00`–`11:00` block — never converges.
 */
function retargetLastBlock(start: string, end: string) {
  return async (request: ModelRequest): Promise<string> => {
    const snapshot = fixerSnapshot(request);
    const target = snapshot.currentBlocks.at(-1);
    expect(target).toBeDefined();
    return JSON.stringify({ moves: [{ blockId: target!.id, start, end }] });
  };
}

/** True when gateway call `index` is a FIXER call (has the `currentBlocks` snapshot). */
function isFixerCall(index: number): boolean {
  return callModelMock.mock.calls[index][0].messages.some((m) =>
    m.content.includes("currentBlocks"),
  );
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM replan_feedback"),
    env.DB.prepare("DELETE FROM schedule_blocks"),
    env.DB.prepare("DELETE FROM routines"),
    env.DB.prepare("DELETE FROM task_documents"),
    env.DB.prepare("DELETE FROM fixed_events"),
    env.DB.prepare("DELETE FROM tasks"),
  ]);
  callModelMock.mockReset();
});

describe("generation auto-runs the bounded validation fixer (spec §4/§6)", () => {
  it("(a) violating draft + converging fixer → repaired blocks persisted, iterations >= 1, violations clean", async () => {
    const taskId = await createTask("Learn guitar");
    callModelMock
      .mockResolvedValueOnce(overlappingDraft(taskId))
      .mockImplementationOnce(retargetLastBlock("12:00", "14:00"));

    const generated = await post("/api/routines/generate");

    expect(generated.status).toBe(200);
    expect(generated.body.status).toBe("draft");
    expect(typeof generated.body.routineId).toBe("string");

    // The loop ran and converged within the cap…
    expect(generated.body.iterations).toBeGreaterThanOrEqual(1);
    expect(generated.body.iterations).toBeLessThanOrEqual(MAX_FIX_ITERATIONS);
    expect(generated.body.violations).toEqual([]);
    expect(generated.body.residual).toEqual([]);

    // …and the response carries the REPAIRED blocks (b2 moved off b1), in the
    // Task-24 minutes shape every client routine response now uses.
    const blocks = generated.body.blocks as Array<{
      start: number;
      end: number;
    }>;
    expect(blocks).toHaveLength(2);
    expect(blocks.map((b) => [b.start, b.end])).toEqual([
      [540, 660], // 09:00–11:00
      [720, 840], // 12:00–14:00
    ]);

    // Draft persisted through the SAME path as before — repaired rows stored,
    // nothing active (draft-only semantics unchanged).
    expect(await countRows("routines")).toBe(1);
    expect(await countRows("schedule_blocks")).toBe(2);
    const routine = await getRoutineRow(generated.body.routineId as string);
    expect(routine?.status).toBe("draft");
    const stored = await env.DB.prepare(
      `SELECT start_time, end_time FROM schedule_blocks
       WHERE routine_id = ? ORDER BY start_time`,
    )
      .bind(generated.body.routineId)
      .all<{ start_time: string; end_time: string }>();
    expect(stored.results.map((r) => [r.start_time, r.end_time])).toEqual([
      ["09:00", "11:00"],
      ["12:00", "14:00"],
    ]);
    const active = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM routines WHERE status = 'active'",
    ).first<{ n: number }>();
    expect(active?.n).toBe(0);

    // Gateway math per the fixer: 1 generation + 1 fix call (≤ cap of 3).
    expect(callModelMock).toHaveBeenCalledTimes(2);
    expect(isFixerCall(0)).toBe(false);
    expect(isFixerCall(1)).toBe(true);
  });

  it("(b) never-converging model THROUGH THE ROUTE → iterations === 3, residual non-empty, exactly 3 fixer calls (cap proof end-to-end)", async () => {
    const taskId = await createTask("Learn guitar");
    callModelMock
      .mockResolvedValueOnce(overlappingDraft(taskId))
      // Every fixer reply keeps b2 (10:30–12:00) overlapping b1 (09:00–11:00).
      .mockImplementation(retargetLastBlock("10:30", "12:00"));

    const generated = await post("/api/routines/generate");

    expect(generated.status).toBe(200);
    expect(generated.body.status).toBe("draft");

    // THE cap proof at route level: overshoot by even 1 iteration is a
    // Critical (spec §6 hard cap) — fixer.test.ts proves it for the loop,
    // this proves it for the wired route.
    expect(generated.body.iterations).toBe(3);
    expect(generated.body.iterations).toBe(MAX_FIX_ITERATIONS);

    // Residual surfaced, never silently accepted.
    const residual = generated.body.residual as Array<{ rule: string }>;
    expect(residual.length).toBeGreaterThan(0);
    expect(residual[0].rule).toBe("overlap");
    expect((generated.body.violations as unknown[]).length).toBeGreaterThan(0);

    // Exactly 3 fixer gateway calls (1 generation + 3 fixes = 4 total);
    // the fixer prompts are the ones carrying the `currentBlocks` snapshot.
    expect(callModelMock).toHaveBeenCalledTimes(4);
    const fixerCalls = callModelMock.mock.calls
      .map((_, index) => isFixerCall(index))
      .filter(Boolean);
    expect(fixerCalls).toHaveLength(MAX_FIX_ITERATIONS);
    expect(isFixerCall(0)).toBe(false);

    // The (still-violating) draft went through the same persistence path; the
    // sanitizer drops the overlapping block, so only one row is stored.
    expect(await countRows("routines")).toBe(1);
    expect(await countRows("schedule_blocks")).toBe(1);
    expect((await getRoutineRow(generated.body.routineId as string))?.status).toBe(
      "draft",
    );
  });

  it("(c) RateLimitedError mid-loop → clean 429 { error }, no routine row beyond what already existed", async () => {
    const taskId = await createTask("Learn guitar");

    // What ALREADY EXISTS: one clean draft routine + its single block.
    callModelMock.mockResolvedValueOnce(cleanDraft(taskId));
    const first = await post("/api/routines/generate");
    expect(first.status).toBe(200);
    const existingRoutineId = first.body.routineId as string;
    const routinesBefore = await countRows("routines");
    const blocksBefore = await countRows("schedule_blocks");
    expect(routinesBefore).toBe(1);
    expect(blocksBefore).toBe(1);

    // Second request: violating draft, then the gateway rate-limits the FIRST
    // fixer call. The loop propagates the error untouched — no internal retry.
    callModelMock
      .mockResolvedValueOnce(overlappingDraft(taskId))
      .mockRejectedValueOnce(new RateLimitedError("40 RPM exceeded"));

    const generated = await post("/api/routines/generate");

    expect(generated.status).toBe(429);
    expect(generated.body.error).toBe("rate_limited");

    // Exactly one attempt at the rejected fixer call — no retry storm:
    // 1st generate (call 1) + 2nd generate (call 2) + 1 rejected fix (call 3).
    expect(callModelMock).toHaveBeenCalledTimes(3);

    // PRECISE assertion for "no partial routine row beyond what already
    // existed": the routines table still holds ONLY the pre-existing draft —
    // same row count, same id set, same untouched status — and schedule_blocks
    // gained nothing. The fix loop ran BEFORE any persistence, so the failed
    // request wrote nothing at all.
    expect(await countRows("routines")).toBe(routinesBefore);
    expect(await countRows("schedule_blocks")).toBe(blocksBefore);
    const ids = await env.DB.prepare("SELECT id FROM routines").all<{ id: string }>();
    expect(ids.results.map((r) => r.id)).toEqual([existingRoutineId]);
    expect((await getRoutineRow(existingRoutineId))?.status).toBe("draft");
  });
});
