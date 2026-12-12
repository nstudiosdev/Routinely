import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";

// POST /api/routines/blocks: adding a task at a date/time creates its block.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function headers(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

async function request(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(`https://example.com${path}`, {
    method,
    headers: headers(),
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function createTask(title: string): Promise<string> {
  const created = await request("POST", "/api/tasks", {
    title,
    type: "obligation",
  });
  expect(created.status).toBe(201);
  return (created.body.task as { id: string }).id;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const token = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${token}`;
});

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM block_submissions"),
    env.DB.prepare("DELETE FROM schedule_blocks"),
    env.DB.prepare("DELETE FROM routines"),
    env.DB.prepare("DELETE FROM fixed_events"),
    env.DB.prepare("DELETE FROM tasks"),
    env.DB.prepare("DELETE FROM profiles"),
  ]);
});

describe("POST /api/routines/blocks", () => {
  it("creates a block for the task at the entered time (and a routine)", async () => {
    const taskId = await createTask("Study math");

    const created = await request("POST", "/api/routines/blocks", {
      taskId,
      day: 6,
      startMinutes: 540,
      endMinutes: 600,
    });

    expect(created.status).toBe(201);
    expect(typeof created.body.routineId).toBe("string");
    const block = created.body.block as {
      taskId: string;
      day: number;
      start: number;
      end: number;
    };
    expect(block).toMatchObject({ taskId, day: 6, start: 540, end: 600 });

    const latest = await request("GET", "/api/routines/latest");
    const blocks = latest.body.blocks as Array<{ taskId: string; start: number }>;
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({ taskId, start: 540 });
  });

  it("rejects an occupied slot with 422", async () => {
    const taskId = await createTask("Study math");
    await request("POST", "/api/routines/blocks", {
      taskId,
      day: 6,
      startMinutes: 540,
      endMinutes: 600,
    });

    const overlap = await request("POST", "/api/routines/blocks", {
      taskId,
      day: 6,
      startMinutes: 570,
      endMinutes: 630,
    });
    expect(overlap.status).toBe(422);
    expect(String(overlap.body.error)).toContain("already taken");

    const latest = await request("GET", "/api/routines/latest");
    expect((latest.body.blocks as unknown[]).length).toBe(1);
  });

  it("rejects a slot outside the available window and an unknown task", async () => {
    const taskId = await createTask("Study math");

    const outside = await request("POST", "/api/routines/blocks", {
      taskId,
      day: 6,
      startMinutes: 60,
      endMinutes: 120,
    });
    expect(outside.status).toBe(422);

    const missing = await request("POST", "/api/routines/blocks", {
      taskId: "no-such-task",
      day: 6,
      startMinutes: 540,
      endMinutes: 600,
    });
    expect(missing.status).toBe(404);
  });
});
