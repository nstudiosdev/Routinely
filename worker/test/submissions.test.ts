import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";

// Per-occurrence block submissions: the dialog's Submit button.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function headers(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

async function seed(): Promise<void> {
  await env.DB.prepare(
    "INSERT INTO routines (id, version, status) VALUES ('routine-1', 1, 'draft')",
  ).run();
  await env.DB.prepare(
    `INSERT INTO schedule_blocks (id, routine_id, task_id, day_of_week, start_time, end_time, kind)
     VALUES ('block-1', 'routine-1', NULL, 6, '09:00', '10:00', 'flexible')`,
  ).run();
}

async function putSubmission(
  body: unknown,
  blockId = "block-1",
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(
    url(`/api/routines/routine-1/blocks/${blockId}/submission`),
    { method: "PUT", headers: headers(), body: JSON.stringify(body) },
  );
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
}

async function listSubmissions(
  from = "2026-12-06",
  to = "2026-12-12",
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(
    url(`/api/routines/submissions?from=${from}&to=${to}`),
    { headers: headers() },
  );
  return {
    status: response.status,
    body: (await response.json()) as Record<string, unknown>,
  };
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
  ]);
});

describe("block submissions", () => {
  it("marks one occurrence and lists it for the week", async () => {
    await seed();
    const put = await putSubmission({ day: "2026-12-12", submitted: true });
    expect(put.status).toBe(200);
    expect(put.body.submission).toMatchObject({
      blockId: "block-1",
      day: "2026-12-12",
    });

    const listed = await listSubmissions();
    expect(listed.status).toBe(200);
    expect(listed.body.submissions).toEqual([
      expect.objectContaining({ blockId: "block-1", day: "2026-12-12" }),
    ]);
  });

  it("is idempotent and clears on submitted: false", async () => {
    await seed();
    await putSubmission({ day: "2026-12-12", submitted: true });
    const again = await putSubmission({ day: "2026-12-12", submitted: true });
    expect(again.status).toBe(200);
    expect((await listSubmissions()).body.submissions).toHaveLength(1);

    const cleared = await putSubmission({ day: "2026-12-12", submitted: false });
    expect(cleared.status).toBe(200);
    expect(cleared.body.submission).toBeNull();
    expect((await listSubmissions()).body.submissions).toEqual([]);
  });

  it("is scoped by date, not by weekly template day", async () => {
    await seed();
    await putSubmission({ day: "2026-12-12", submitted: true });
    const nextWeek = await listSubmissions("2026-12-13", "2026-12-19");
    expect(nextWeek.body.submissions).toEqual([]);
  });

  it("rejects a malformed day or non-boolean submitted with 422", async () => {
    await seed();
    expect(
      (await putSubmission({ day: "12/12/2026", submitted: true })).status,
    ).toBe(422);
    expect(
      (await putSubmission({ day: "2026-12-12", submitted: "yes" })).status,
    ).toBe(422);
    expect((await listSubmissions("nope", "2026-12-12")).status).toBe(422);
  });

  it("404s an unknown block", async () => {
    await seed();
    const missing = await putSubmission(
      { day: "2026-12-12", submitted: true },
      "block-missing",
    );
    expect(missing.status).toBe(404);
  });

  it("removes the submission when its block is deleted", async () => {
    await seed();
    await putSubmission({ day: "2026-12-12", submitted: true });
    await env.DB.prepare("DELETE FROM schedule_blocks WHERE id = 'block-1'").run();
    expect((await listSubmissions()).body.submissions).toEqual([]);
  });
});
