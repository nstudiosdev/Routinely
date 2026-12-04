import { SELF, applyD1Migrations, env as cloudflareEnv, type D1Migration } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { callModel } from "../src/ai/gateway";
import type { Env } from "../src/env";

// The summarize consumer's ONE model call is mocked — never real NIM
// (Task 7 brief: tests `vi.mock` the gateway module).
vi.mock("../src/ai/gateway", () => ({
  callModel: vi.fn(),
}));
const callModelMock = vi.mocked(callModel);

// Migrations are injected as a test-only binding by vitest.config.ts (read in
// Node) — same pattern as tasks_routes.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface DocRow {
  status: string;
  summary: string;
  facts: string;
  error: string | null;
  attempts: number;
}

async function getRow(documentId: string): Promise<DocRow | null> {
  return env.DB.prepare(
    "SELECT status, summary, facts, error, attempts FROM task_documents WHERE id = ?",
  )
    .bind(documentId)
    .first<DocRow>();
}

/** Polls D1 until the document row satisfies [predicate] (queue dispatch is async). */
async function waitForRow(
  documentId: string,
  predicate: (row: DocRow) => boolean,
  timeoutMs: number,
): Promise<DocRow> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const row = await getRow(documentId);
    if (row !== null && predicate(row)) return row;
    if (Date.now() > deadline) {
      throw new Error(
        `timed out waiting for document ${documentId}; last row: ${JSON.stringify(row)}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

async function createTask(): Promise<string> {
  const response = await SELF.fetch(url("/api/tasks"), {
    method: "POST",
    headers: jsonHeaders(),
    body: JSON.stringify({ title: "Learn guitar", type: "hobby" }),
  });
  expect(response.status).toBe(201);
  const body = (await response.json()) as { task?: { id?: string } };
  return body.task!.id!;
}

interface PostResult {
  status: number;
  body: Record<string, unknown>;
}

async function postDocument(
  taskId: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = jsonHeaders(),
): Promise<PostResult> {
  const response = await SELF.fetch(url(`/api/tasks/${taskId}/documents`), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;
});

// The isolate keeps D1 storage between tests — clear documents (and the tasks
// that cascade to them) so each test counts over a known state. Mocks are
// reset per test so each case scripts its own model behaviour.
beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM task_documents"),
    env.DB.prepare("DELETE FROM tasks"),
  ]);
  callModelMock.mockReset();
});

describe("POST /api/tasks/:id/documents + summarize queue", () => {
  it("accepts extracted text (202 pending), runs the queue, stores summary + facts as cached", async () => {
    // Step 1 happy path: mocked callModel returns the facts JSON.
    callModelMock.mockResolvedValue(
      JSON.stringify({
        summary: "Weekly labs due every Friday",
        facts: { weight: 3, hours: 4, deadlines: ["2026-12-20"], topics: ["labs"] },
      }),
    );

    const taskId = await createTask();
    const posted = await postDocument(taskId, {
      filename: "syllabus.pdf",
      text: "CS101: weekly labs due every Friday. Exam on 2026-12-20.",
    });

    // 202 { documentId, status: 'pending' } — text only, never a file.
    expect(posted.status).toBe(202);
    expect(posted.body.status).toBe("pending");
    const documentId = posted.body.documentId;
    expect(typeof documentId).toBe("string");

    // The row exists as pending before the queue consumer gets to it.
    const initial = await getRow(documentId as string);
    expect(initial?.status).toBe("pending");

    // Run the queue: miniflare dispatches the enqueued message to the
    // consumer; wait for it to finish (maxBatchTimeout is 1s).
    const cached = await waitForRow(documentId as string, (row) => row.status === "cached", 15_000);
    expect(cached.summary).toBe("Weekly labs due every Friday");
    expect(JSON.parse(cached.facts)).toEqual({
      weight: 3,
      hours: 4,
      deadlines: ["2026-12-20"],
      topics: ["labs"],
    });
    expect(cached.error).toBeNull();

    // Exactly ONE model call for the one delivery.
    expect(callModelMock).toHaveBeenCalledTimes(1);

    // GET exposes the chip data the attach sheet renders.
    const list = await SELF.fetch(url(`/api/tasks/${taskId}/documents`), {
      headers: jsonHeaders(),
    });
    expect(list.status).toBe(200);
    const listed = (await list.json()) as { documents?: Array<Record<string, unknown>> };
    expect(listed.documents).toHaveLength(1);
    expect(listed.documents![0]).toMatchObject({
      documentId,
      filename: "syllabus.pdf",
      status: "cached",
      summary: "Weekly labs due every Friday",
    });
  }, 30_000);

  it("marks the document failed with an error after 3 delivery attempts when callModel keeps throwing", async () => {
    // Step 1 failure path (Review Focus 5): the mock throws on every attempt;
    // the queue advances delivery attempts (maxRetries = 2 → 3 attempts).
    callModelMock.mockRejectedValue(new Error("NIM unavailable (mocked)"));

    const taskId = await createTask();
    const posted = await postDocument(taskId, {
      filename: "syllabus.pdf",
      text: "CS101: weekly labs due every Friday.",
    });
    expect(posted.status).toBe(202);
    const documentId = posted.body.documentId as string;

    const failed = await waitForRow(documentId, (row) => row.status === "failed", 30_000);
    expect(failed.error).toContain("NIM unavailable (mocked)");
    expect(failed.attempts).toBe(3);

    // One model call per delivery attempt — no internal retry storms.
    expect(callModelMock).toHaveBeenCalledTimes(3);
  }, 45_000);

  it("fails the document when the model output is not valid summary/facts JSON (zod gate)", async () => {
    callModelMock.mockResolvedValue("I could not extract any facts from that document.");

    const taskId = await createTask();
    const posted = await postDocument(taskId, {
      filename: "notes.pdf",
      text: "Some free-form notes.",
    });
    expect(posted.status).toBe(202);
    const documentId = posted.body.documentId as string;

    const failed = await waitForRow(documentId, (row) => row.status === "failed", 30_000);
    expect(failed.error).toContain("model output");
    expect(failed.attempts).toBe(3);
  }, 45_000);

  it("re-POSTing the same filename+text is idempotent: one row, same documentId, re-queued", async () => {
    callModelMock.mockResolvedValue(
      JSON.stringify({ summary: "First summary", facts: { topics: ["labs"] } }),
    );

    const taskId = await createTask();
    const payload = { filename: "syllabus.pdf", text: "CS101: weekly labs." };

    const first = await postDocument(taskId, payload);
    expect(first.status).toBe(202);
    const documentId = first.body.documentId as string;
    await waitForRow(documentId, (row) => row.status === "cached", 15_000);

    // Retry (idempotent by filename hash): same documentId, row reset to
    // pending and re-summarized — never a duplicate row.
    const second = await postDocument(taskId, payload);
    expect(second.status).toBe(202);
    expect(second.body.documentId).toBe(documentId);
    expect((await getRow(documentId))?.status).toBe("pending");

    await waitForRow(documentId, (row) => row.status === "cached", 15_000);
    const count = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM task_documents WHERE task_id = ?",
    )
      .bind(taskId)
      .first<{ n: number }>();
    expect(count?.n).toBe(1);
  }, 45_000);

  it("rejects invalid bodies (422), unknown tasks (404) and missing auth (401) without inserting", async () => {
    const taskId = await createTask();

    const emptyText = await postDocument(taskId, { filename: "a.pdf", text: "" });
    expect(emptyText.status).toBe(422);
    expect(typeof emptyText.body.error).toBe("string");

    const emptyName = await postDocument(taskId, { filename: "", text: "hello" });
    expect(emptyName.status).toBe(422);

    const unknownTask = await postDocument("no-such-task", { filename: "a.pdf", text: "hello" });
    expect(unknownTask.status).toBe(404);

    const unauthenticated = await postDocument(
      taskId,
      { filename: "a.pdf", text: "hello" },
      { "content-type": "application/json" },
    );
    expect(unauthenticated.status).toBe(401);

    const count = await env.DB.prepare("SELECT COUNT(*) AS n FROM task_documents").first<{
      n: number;
    }>();
    expect(count?.n).toBe(0);
    expect(callModelMock).not.toHaveBeenCalled();
  });
});
