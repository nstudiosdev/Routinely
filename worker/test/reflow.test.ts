import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { schedulableWindow } from "../src/routine/reflow";
import type { Env } from "../src/env";

// POST /api/routines/apply-window: a preset save must move blocks that no
// longer fit the new wake/sleep window. Deterministic, no model call.

type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

async function putSettings(body: Record<string, unknown>): Promise<void> {
  const response = await SELF.fetch(url("/api/settings"), {
    method: "PUT",
    headers: jsonHeaders(),
    body: JSON.stringify(body),
  });
  expect(response.status).toBe(200);
}

async function applyWindow(): Promise<{
  status: number;
  body: Record<string, unknown>;
}> {
  const response = await SELF.fetch(url("/api/routines/apply-window"), {
    method: "POST",
    headers: jsonHeaders(),
  });
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

async function insertRoutine(id = "routine-1"): Promise<string> {
  await env.DB.prepare(
    "INSERT INTO routines (id, version, status) VALUES (?, 1, 'draft')",
  )
    .bind(id)
    .run();
  return id;
}

async function insertBlock(
  id: string,
  routineId: string,
  day: number,
  start: string,
  end: string,
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO schedule_blocks (id, routine_id, task_id, day_of_week, start_time, end_time, kind)
     VALUES (?, ?, NULL, ?, ?, ?, 'flexible')`,
  )
    .bind(id, routineId, day, start, end)
    .run();
}

async function blockRow(
  id: string,
): Promise<{ day: number; start: string; end: string } | null> {
  return env.DB.prepare(
    "SELECT day_of_week AS day, start_time AS start, end_time AS end FROM schedule_blocks WHERE id = ?",
  )
    .bind(id)
    .first<{ day: number; start: string; end: string }>();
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
    env.DB.prepare("DELETE FROM fixed_events"),
    env.DB.prepare("DELETE FROM profiles"),
  ]);
});

describe("schedulableWindow", () => {
  it("uses the stored edges, clamped to the worker grid", () => {
    expect(
      schedulableWindow({ availableHoursStart: "09:45", availableHoursEnd: "23:00" }),
    ).toEqual({ start: 9 * 60 + 45, end: 23 * 60 });
    // Unset or inverted → the default 07:00-23:00 window.
    expect(schedulableWindow({})).toEqual({ start: 7 * 60, end: 23 * 60 });
    expect(
      schedulableWindow({ availableHoursStart: "23:00", availableHoursEnd: "07:00" }),
    ).toEqual({ start: 7 * 60, end: 23 * 60 });
    // Custom opens the whole board.
    expect(
      schedulableWindow({ availableHoursStart: "00:00", availableHoursEnd: "24:00" }),
    ).toEqual({ start: 0, end: 24 * 60 });
  });
});

describe("POST /api/routines/apply-window", () => {
  it("no routine yet → applied false, nothing written", async () => {
    await putSettings({ availableHoursStart: "09:45", availableHoursEnd: "23:00" });
    const result = await applyWindow();
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      applied: false,
      reason: "no_routine",
      moved: 0,
    });
  });

  it("moves a block that sits inside the new sleep window", async () => {
    const routineId = await insertRoutine();
    await insertBlock("block-1", routineId, 1, "07:00", "09:00"); // Mon
    await putSettings({ availableHoursStart: "09:45", availableHoursEnd: "23:00" });

    const result = await applyWindow();
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ applied: true, moved: 1, kept: 0, unplaced: 0 });

    const row = await blockRow("block-1");
    expect(row).not.toBeNull();
    expect(row!.day).toBe(1);
    expect(row!.start).toBe("09:45");
    // Duration is preserved.
    const start = Number(row!.start.slice(0, 2)) * 60 + Number(row!.start.slice(3, 5));
    const end = Number(row!.end.slice(0, 2)) * 60 + Number(row!.end.slice(3, 5));
    expect(end - start).toBe(120);
  });

  it("keeps a block that already fits the window", async () => {
    const routineId = await insertRoutine();
    await insertBlock("block-1", routineId, 1, "10:00", "11:00");
    await putSettings({ availableHoursStart: "09:45", availableHoursEnd: "23:00" });

    const result = await applyWindow();
    expect(result.body).toMatchObject({ moved: 0, kept: 1, unplaced: 0 });
    expect(await blockRow("block-1")).toMatchObject({
      day: 1,
      start: "10:00",
      end: "11:00",
    });
  });

  it("routes around a fixed event and its buffers", async () => {
    const routineId = await insertRoutine();
    await insertBlock("block-1", routineId, 1, "07:00", "09:00");
    await env.DB.prepare(
      `INSERT INTO fixed_events (id, title, recur_rule, start_time, duration_minutes, buffer_before_minutes, buffer_after_minutes)
       VALUES (?, ?, ?, ?, ?, 0, 0)`,
    )
      .bind("event-1", "Class", "FREQ=WEEKLY;BYDAY=MO", "09:45", 120)
      .run();
    await putSettings({ availableHoursStart: "09:45", availableHoursEnd: "23:00" });

    const result = await applyWindow();
    expect(result.body).toMatchObject({ moved: 1, kept: 0, unplaced: 0 });
    // 09:45-11:45 is occupied; adjacency is free, so 11:45 is the first slot.
    expect(await blockRow("block-1")).toMatchObject({
      day: 1,
      start: "11:45",
      end: "13:45",
    });
  });

  it("reports a block it cannot place instead of dropping it", async () => {
    const routineId = await insertRoutine();
    // A 16 h block cannot fit the 13 h 15 window.
    await insertBlock("block-1", routineId, 1, "07:00", "23:00");
    await putSettings({ availableHoursStart: "09:45", availableHoursEnd: "23:00" });

    const result = await applyWindow();
    expect(result.body).toMatchObject({ moved: 0, kept: 0, unplaced: 1 });
    // The row survives untouched so the user can regenerate.
    expect(await blockRow("block-1")).toMatchObject({
      day: 1,
      start: "07:00",
      end: "23:00",
    });
  });
});
