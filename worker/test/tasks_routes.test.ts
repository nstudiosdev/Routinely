import { SELF, applyD1Migrations, env as cloudflareEnv, type D1Migration } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";

// Migrations are injected as a test-only binding by vitest.config.ts (read in
// Node) — same pattern as tasks_db.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

// Bearer token for the auth header every task route requires. Signed with the
// SESSION_SECRET binding injected by vitest.config.ts, so requireAuth verifies
// it without any Google round-trip.
let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;
});

// The isolate keeps D1 storage between tests — clear tasks so each test counts
// over a known state.
beforeEach(async () => {
  await env.DB.prepare("DELETE FROM tasks").run();
});

describe("task CRUD routes", () => {
  it("roundtrip: POST → GET → PATCH → DELETE with the auth header", async () => {
    // POST → 201 { task }
    const post = await SELF.fetch(url("/api/tasks"), {
      method: "POST",
      headers: jsonHeaders(),
      body: JSON.stringify({
        title: "Learn guitar",
        type: "hobby",
        estHoursPerWeek: 3,
        estMinutesPerDay: 30,
        acceptanceCriteria: "Play one song start to finish",
      }),
    });
    expect(post.status).toBe(201);
    const created = (await post.json()) as { task?: Record<string, unknown> };
    expect(typeof created.task).toBe("object");
    expect(created.task!.title).toBe("Learn guitar");
    expect(created.task!.type).toBe("hobby");
    expect(created.task!.source).toBe("manual");
    expect(created.task!.estHoursPerWeek).toBe(3);
    expect(created.task!.estMinutesPerDay).toBe(30);
    expect(created.task!.acceptanceCriteria).toBe("Play one song start to finish");
    expect(typeof created.task!.id).toBe("string");
    expect(typeof created.task!.createdAt).toBe("string");

    // GET → { tasks: [...] } containing the created task
    const list = await SELF.fetch(url("/api/tasks"), { headers: jsonHeaders() });
    expect(list.status).toBe(200);
    const listed = (await list.json()) as { tasks?: Array<Record<string, unknown>> };
    expect(Array.isArray(listed.tasks)).toBe(true);
    expect(listed.tasks).toHaveLength(1);
    expect(listed.tasks![0].id).toBe(created.task!.id);

    // PATCH → { task } with only the patched fields changed
    const taskId = created.task!.id as string;
    const patch = await SELF.fetch(url(`/api/tasks/${taskId}`), {
      method: "PATCH",
      headers: jsonHeaders(),
      body: JSON.stringify({ title: "Learn guitar in 4 weeks", estMinutesPerDay: 45 }),
    });
    expect(patch.status).toBe(200);
    const patched = (await patch.json()) as { task?: Record<string, unknown> };
    expect(patched.task!.title).toBe("Learn guitar in 4 weeks");
    expect(patched.task!.estMinutesPerDay).toBe(45);
    expect(patched.task!.estHoursPerWeek).toBe(3); // untouched
    expect(patched.task!.id).toBe(taskId);

    // DELETE → 204, task gone
    const remove = await SELF.fetch(url(`/api/tasks/${taskId}`), {
      method: "DELETE",
      headers: jsonHeaders(),
    });
    expect(remove.status).toBe(204);

    const after = await SELF.fetch(url("/api/tasks"), { headers: jsonHeaders() });
    const remaining = (await after.json()) as { tasks?: unknown[] };
    expect(remaining.tasks).toHaveLength(0);
  });

  it("unauthenticated GET /api/tasks → 401 { error }", async () => {
    const response = await SELF.fetch(url("/api/tasks"));

    expect(response.status).toBe(401);
    const body = (await response.json()) as { error?: unknown };
    expect(typeof body.error).toBe("string");
  });

  it("POST with an empty title → 422 { error } and creates nothing", async () => {
    const response = await SELF.fetch(url("/api/tasks"), {
      method: "POST",
      headers: jsonHeaders(),
      body: JSON.stringify({ title: "", type: "obligation" }),
    });

    expect(response.status).toBe(422);
    const body = (await response.json()) as { error?: unknown };
    expect(typeof body.error).toBe("string");

    const list = await SELF.fetch(url("/api/tasks"), { headers: jsonHeaders() });
    const listed = (await list.json()) as { tasks?: unknown[] };
    expect(listed.tasks).toHaveLength(0);
  });

  it("PATCH with an unknown id → 404 { error } (JSON, not a thrown error)", async () => {
    const response = await SELF.fetch(url("/api/tasks/no-such-id"), {
      method: "PATCH",
      headers: jsonHeaders(),
      body: JSON.stringify({ title: "Anything" }),
    });

    expect(response.status).toBe(404);
    const body = (await response.json()) as { error?: unknown };
    expect(typeof body.error).toBe("string");
  });
});
