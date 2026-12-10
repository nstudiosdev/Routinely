import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { callModel } from "../src/ai/gateway";
import type { Env } from "../src/env";

// Task 6: the generation flow's ONE model path is mocked — never real NIM
// (same `vi.mock` pattern as generate.test.ts / fixer.test.ts).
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

/** POST helper; no `body` option → bodyless request (an absent body is valid). */
async function post(
  path: string,
  options: { body?: unknown; headers?: Record<string, string> } = {},
): Promise<PostResult> {
  const response = await SELF.fetch(url(path), {
    method: "POST",
    headers: options.headers ?? jsonHeaders(),
    ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function createTask(title: string): Promise<string> {
  const created = await post("/api/tasks", {
    body: { title, type: "obligation" },
  });
  expect(created.status).toBe(201);
  return (created.body.task as { id: string }).id;
}

/** Model output: one valid block for the given task (a clean draft). */
function blocksJson(taskId: string): string {
  return JSON.stringify({
    blocks: [{ taskId, day: 1, start: "09:00", end: "11:00", kind: "flexible" }],
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;
});

// D1 storage persists between tests in the isolate — clear what generation
// touches (FK order: feedback → blocks → routines → documents → tasks).
// The mock is reset per test so each case scripts its own model behaviour.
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

describe("POST /api/routines/generate — client model selection (Task 6)", () => {
  it('generate with model: "nvidia/nemotron-3.5-bolt-e4b" → gateway received that exact id', async () => {
    const taskId = await createTask("Learn guitar");
    callModelMock.mockResolvedValue(blocksJson(taskId));

    const generated = await post("/api/routines/generate", {
      body: { model: "nvidia/nemotron-3.5-bolt-e4b" },
    });

    expect(generated.status).toBe(200);
    expect(generated.body.status).toBe("draft");
    expect(callModelMock).toHaveBeenCalledTimes(1);
    expect(callModelMock.mock.calls[0][0].model).toBe(
      "nvidia/nemotron-3.5-bolt-e4b",
    );
  });

  it('generate with model: "evil/x" → 422 AND the gateway is never called', async () => {
    await createTask("Learn guitar");
    callModelMock.mockResolvedValue(
      JSON.stringify({ questions: ["What time do your guitar lessons start?"] }),
    );

    const generated = await post("/api/routines/generate", {
      body: { model: "evil/x" },
    });

    expect(generated.status).toBe(422);
    expect(generated.body.error).toBe("unknown model");
    // Unknown id dies in resolveModel BEFORE performGeneration — no model
    // call, no routine row.
    expect(callModelMock).not.toHaveBeenCalled();
  });

  it("generate without model → gateway received undefined (default path preserved)", async () => {
    const taskId = await createTask("Learn guitar");
    callModelMock.mockResolvedValue(blocksJson(taskId));

    const generated = await post("/api/routines/generate");

    expect(generated.status).toBe(200);
    expect(generated.body.status).toBe("draft");
    expect(callModelMock).toHaveBeenCalledTimes(1);
    // Absent `model` must NOT resolve to the registry default id — the
    // gateway applies its own default (ModelRequest.model stays undefined).
    expect(callModelMock.mock.calls[0][0].model).toBeUndefined();
  });

  // Task 6.5 (reviewer-flagged gap): regenerate threads `model` the same way
  // generate does — the path existed since Task 6 but had no test here.
  it('regenerate with model: "nvidia/nemotron-3.5-bolt-e4b" → gateway received that exact id', async () => {
    const taskId = await createTask("Learn guitar");
    callModelMock.mockResolvedValue(blocksJson(taskId));

    const first = await post("/api/routines/generate");
    expect(first.status).toBe(200);
    const firstId = first.body.routineId as string;

    const regenerated = await post(`/api/routines/${firstId}/regenerate`, {
      body: { model: "nvidia/nemotron-3.5-bolt-e4b" },
    });

    expect(regenerated.status).toBe(200);
    expect(regenerated.body.status).toBe("draft");
    // 1 call for the initial generate (default path) + 1 for the regenerate.
    expect(callModelMock).toHaveBeenCalledTimes(2);
    expect(callModelMock.mock.calls[1][0].model).toBe(
      "nvidia/nemotron-3.5-bolt-e4b",
    );
  });

  // Task 6.6 (reviewer ruling): the ≤3 validation-fixer calls must honor the
  // selected model too — generation/repair already did, the fixer did not.
  it("generate with model → a violating draft sends EVERY callModel (incl. the fixer's) that id", async () => {
    const taskId = await createTask("Learn guitar");
    // Two strictly-overlapping flexible blocks → exactly one `overlap`
    // violation, so performGeneration enters the bounded fixer loop. The
    // reply is not a patch shape, so each fixer iteration is a no-op and the
    // loop runs to its cap of 3: 1 generate call + 3 fixer calls.
    const overlapping = JSON.stringify({
      blocks: [
        { taskId, day: 1, start: "09:00", end: "11:00", kind: "flexible" },
        { taskId, day: 1, start: "10:00", end: "12:00", kind: "flexible" },
      ],
    });
    callModelMock.mockResolvedValue(overlapping);

    const generated = await post("/api/routines/generate", {
      body: { model: "nvidia/nemotron-3.5-bolt-e4b" },
    });

    expect(generated.status).toBe(200);
    expect(generated.body.status).toBe("draft");
    // Proof the fix loop actually ran (iterations 0 would mean it never did).
    expect(generated.body.iterations).toBe(3);
    expect(callModelMock).toHaveBeenCalledTimes(4);
    callModelMock.mock.calls.forEach((call, index) => {
      expect(call[0].model, `callModel #${index}`).toBe(
        "nvidia/nemotron-3.5-bolt-e4b",
      );
    });
  });
});
