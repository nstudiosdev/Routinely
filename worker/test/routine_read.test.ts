import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";
import {
  insertRoutine,
  insertScheduleBlocks,
  insertTask,
  type NewScheduleBlock,
  type TaskDraft,
} from "../src/db/queries";

// GET /api/routines/latest + PATCH /api/routines/:id/blocks/:blockId —
// the two read/save routes the Routine grid needs (Task 5 consumes them).
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface HttpResult {
  status: number;
  body: Record<string, unknown>;
}

async function get(
  path: string,
  headers: Record<string, string> = jsonHeaders(),
): Promise<HttpResult> {
  const response = await SELF.fetch(url(path), { headers });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function patch(
  path: string,
  body: unknown,
  headers: Record<string, string> = jsonHeaders(),
): Promise<HttpResult> {
  const response = await SELF.fetch(url(path), {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

const draft: TaskDraft = {
  title: "Finish compiler assignment",
  description: "Implement the type checker and submit the report",
  type: "obligation",
  source: "education",
  weight: 4,
  estHoursPerWeek: 6,
  estMinutesPerDay: 45,
  deadline: "2026-12-20T23:59:00.000Z",
  acceptanceCriteria: "All unit tests pass and the report is submitted",
  proofType: "test_output",
  verificationMode: "full",
};

// Same fixture style as ops.test.ts: Mon 10:00–12:00 (A, under test),
// Mon 13:00–14:00 neighbour (B), Mon 07:00–07:30 (C), Tue 10:00–10:30 (E).
async function seedFixture(): Promise<{ routineId: string; taskId: string }> {
  const task = await insertTask(env, draft);
  const routine = await insertRoutine(env, { generatedFrom: { source: "read-test" } });
  const blocks: NewScheduleBlock[] = [
    { id: "blk-c", taskId: task.id, day: 1, start: "07:00", end: "07:30", kind: "flexible" },
    { id: "blk-a", taskId: task.id, day: 1, start: "10:00", end: "12:00", kind: "flexible" },
    { id: "blk-b", taskId: task.id, day: 1, start: "13:00", end: "14:00", kind: "flexible" },
    { id: "blk-e", taskId: task.id, day: 2, start: "10:00", end: "10:30", kind: "flexible" },
  ];
  await insertScheduleBlocks(env, routine.id, blocks);
  return { routineId: routine.id, taskId: task.id };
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
});

describe("GET /api/routines/latest", () => {
  it("returns the seeded routine with minutes-shaped blocks and its true status", async () => {
    const { routineId, taskId } = await seedFixture();

    const result = await get("/api/routines/latest");

    expect(result.status).toBe(200);
    expect(result.body.routineId).toBe(routineId);
    expect(result.body.version).toBe(1);
    expect(result.body.status).toBe("draft");
    expect(result.body.blocks).toEqual([
      { id: "blk-c", taskId, day: 1, start: 420, end: 450, kind: "flexible" },
      { id: "blk-a", taskId, day: 1, start: 600, end: 720, kind: "flexible" },
      { id: "blk-b", taskId, day: 1, start: 780, end: 840, kind: "flexible" },
      { id: "blk-e", taskId, day: 2, start: 600, end: 630, kind: "flexible" },
    ]);
  });

  it("accepts a block that ends at midnight (24:00)", async () => {
    const { routineId, taskId } = await seedFixture();
    await insertScheduleBlocks(env, routineId, [
      { id: "blk-late", taskId, day: 6, start: "22:30", end: "24:00", kind: "flexible" },
    ]);

    const result = await get("/api/routines/latest");

    expect(result.status).toBe(200);
    const blocks = result.body.blocks as Array<{ id: string; end: number }>;
    expect(blocks.find((block) => block.id === "blk-late")?.end).toBe(1440);
  });

  it("with no routine → 200 status none and an empty block list (NOT 404)", async () => {
    const result = await get("/api/routines/latest");

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      routineId: null,
      version: null,
      status: "none",
      blocks: [],
    });
  });

  it("requires a session (401 without the bearer token)", async () => {
    const result = await get("/api/routines/latest", {
      "content-type": "application/json",
    });

    expect(result.status).toBe(401);
  });
});

describe("PATCH /api/routines/:id/blocks/:blockId", () => {
  it("move {day, startMinutes} → 200 and the re-read row shows the moved block", async () => {
    const { routineId, taskId } = await seedFixture();

    const result = await patch(`/api/routines/${routineId}/blocks/blk-a`, {
      day: 3,
      startMinutes: 600,
    });

    expect(result.status).toBe(200);
    expect(result.body.block).toEqual({
      id: "blk-a",
      taskId,
      day: 3,
      start: 600,
      end: 720,
      kind: "flexible",
    });
    // The D1 row itself moved (Wednesday 10:00–12:00).
    const row = await env.DB.prepare(
      "SELECT day_of_week, start_time, end_time FROM schedule_blocks WHERE id = ?",
    )
      .bind("blk-a")
      .first<{ day_of_week: number; start_time: string; end_time: string }>();
    expect(row).toEqual({ day_of_week: 3, start_time: "10:00", end_time: "12:00" });
  });

  it("resize {endMinutes} → 200 and the re-read row shows the new end", async () => {
    const { routineId, taskId } = await seedFixture();

    const result = await patch(`/api/routines/${routineId}/blocks/blk-a`, {
      endMinutes: 735,
    });

    expect(result.status).toBe(200);
    expect(result.body.block).toEqual({
      id: "blk-a",
      taskId,
      day: 1,
      start: 600,
      end: 735,
      kind: "flexible",
    });
    const row = await env.DB.prepare(
      "SELECT end_time FROM schedule_blocks WHERE id = ?",
    )
      .bind("blk-a")
      .first<{ end_time: string }>();
    expect(row?.end_time).toBe("12:15");
  });

  it("an empty body matches neither shape → 422", async () => {
    const { routineId } = await seedFixture();

    const result = await patch(`/api/routines/${routineId}/blocks/blk-a`, {});

    expect(result.status).toBe(422);
  });

  it("unknown block → 404", async () => {
    const { routineId } = await seedFixture();

    const result = await patch(`/api/routines/${routineId}/blocks/no-such-block`, {
      day: 1,
      startMinutes: 600,
    });

    expect(result.status).toBe(404);
  });

  it("unknown routine → 404", async () => {
    await seedFixture();

    const result = await patch("/api/routines/no-such-routine/blocks/blk-a", {
      day: 1,
      startMinutes: 600,
    });

    expect(result.status).toBe(404);
  });

  it("block of another routine → 404", async () => {
    const { routineId } = await seedFixture();
    const other = await insertRoutine(env, {
      generatedFrom: { source: "read-test-other" },
    });

    const result = await patch(`/api/routines/${other.id}/blocks/blk-a`, {
      day: 1,
      startMinutes: 600,
    });

    expect(result.status).toBe(404);
    // The block still belongs to the first routine (untouched).
    expect(routineId).not.toBe(other.id);
  });

  it("requires a session (401 without the bearer token)", async () => {
    const { routineId } = await seedFixture();

    const result = await patch(
      `/api/routines/${routineId}/blocks/blk-a`,
      { day: 1, startMinutes: 600 },
      { "content-type": "application/json" },
    );

    expect(result.status).toBe(401);
  });
});
