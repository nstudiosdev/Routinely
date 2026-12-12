import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";
import {
  insertMilestone,
  insertMilestoneDocument,
  type Milestone,
  type NewMilestone,
} from "../src/db/queries";

// GET/PATCH/POST /api/milestones (plan Task 3) — same harness pattern as
// offtimes.test.ts. Milestones have no authoring route yet (generation is a
// later task), so rows are seeded through the Task 1 query layer.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

const DAY = "2026-12-07";
const UTC_TODAY = new Date().toISOString().slice(0, 10);

let authHeader: string;
let seeded: Milestone;
let todayMilestone: Milestone;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface DocumentBody {
  id: string;
  filename: string;
  createdAt?: string;
}

interface MilestoneBody {
  id: string;
  taskId: string | null;
  day: string;
  title: string;
  dueTime: string | null;
  source: string;
  done: boolean;
  createdAt: string;
  documents?: DocumentBody[];
}

interface ListResponse {
  milestones: MilestoneBody[];
}

/**
 * One request against the worker. The body is parsed defensively: during the
 * RED run the router answers plain-text "Not Found", which is not JSON.
 */
async function request(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = jsonHeaders(),
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(url(path), {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text !== "") {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { raw: text };
    }
  }
  return { status: response.status, body: parsed };
}

async function seedMilestone(overrides: Partial<NewMilestone> = {}): Promise<Milestone> {
  return insertMilestone(env, {
    taskId: null,
    day: DAY,
    title: "Submit the compiler assignment",
    dueTime: "12:00",
    source: "from acceptance criteria",
    ...overrides,
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;

  seeded = await seedMilestone();
  await insertMilestoneDocument(env, {
    milestoneId: seeded.id,
    filename: "proof.pdf",
    text: "all unit tests pass",
  });
  await insertMilestoneDocument(env, {
    milestoneId: seeded.id,
    filename: "screenshot.png",
    text: "green suite",
  });

  todayMilestone = await seedMilestone({
    day: UTC_TODAY,
    title: "Daily review",
    dueTime: null,
    source: "from deadline",
  });
});

describe("milestones routes (/api/milestones)", () => {
  it("GET returns a seeded milestone with its documents inlined", async () => {
    const listed = await request("GET", `/api/milestones?day=${DAY}`);

    expect(listed.status).toBe(200);
    const milestones = (listed.body as unknown as ListResponse).milestones;
    const found = milestones.find((m) => m.id === seeded.id);

    expect(found).toBeDefined();
    expect(found?.taskId).toBeNull();
    expect(found?.day).toBe(DAY);
    expect(found?.title).toBe("Submit the compiler assignment");
    expect(found?.dueTime).toBe("12:00");
    expect(found?.source).toBe("from acceptance criteria");
    expect(found?.done).toBe(false);
    expect(typeof found?.createdAt).toBe("string");

    expect(found?.documents?.map((d) => d.filename)).toEqual([
      "proof.pdf",
      "screenshot.png",
    ]);
    for (const document of found?.documents ?? []) {
      expect(typeof document.id).toBe("string");
      expect(document.id.length).toBeGreaterThan(0);
    }
  });

  it("GET without a day defaults to UTC today", async () => {
    const listed = await request("GET", "/api/milestones");

    expect(listed.status).toBe(200);
    const milestones = (listed.body as unknown as ListResponse).milestones;
    expect(
      milestones.some((m) => m.id === todayMilestone.id && m.day === UTC_TODAY),
    ).toBe(true);
  });

  it("GET range mode returns only milestones inside [from, to]", async () => {
    const inRange = await seedMilestone({ day: "2026-12-08", title: "Range hit" });
    const miss = await seedMilestone({ day: "2026-12-20", title: "Range miss" });

    const listed = await request(
      "GET",
      "/api/milestones?from=2026-12-07&to=2026-12-08",
    );

    expect(listed.status).toBe(200);
    const milestones = (listed.body as unknown as ListResponse).milestones;
    const ids = milestones.map((m) => m.id);
    expect(ids).toContain(seeded.id);
    expect(ids).toContain(inRange.id);
    expect(milestones.every((m) => m.day >= "2026-12-07" && m.day <= "2026-12-08")).toBe(
      true,
    );
    expect(ids).not.toContain(miss.id);
    expect(milestones[0]?.documents).toEqual([]);
  });

  it("GET range mode rejects a malformed or inverted window", async () => {
    const bad = await request("GET", "/api/milestones?from=nope&to=2026-12-08");
    expect(bad.status).toBe(422);
    const inverted = await request(
      "GET",
      "/api/milestones?from=2026-12-08&to=2026-12-07",
    );
    expect(inverted.status).toBe(422);
  });

  it("PATCH ticks a milestone → 200 and persists", async () => {
    const target = await seedMilestone({ title: "Ship the hotfix" });

    const patched = await request("PATCH", `/api/milestones/${target.id}`, {
      done: true,
    });

    expect(patched.status).toBe(200);
    expect((patched.body.milestone as MilestoneBody).id).toBe(target.id);
    expect((patched.body.milestone as MilestoneBody).done).toBe(true);

    const listed = await request("GET", `/api/milestones?day=${DAY}`);
    const stored = (listed.body as unknown as ListResponse).milestones.find(
      (m) => m.id === target.id,
    );
    expect(stored?.done).toBe(true);
  });

  it("PATCH an unknown id → 404", async () => {
    const patched = await request("PATCH", "/api/milestones/no-such-id", {
      done: true,
    });

    expect(patched.status).toBe(404);
  });

  it('PATCH with a non-boolean done → 422', async () => {
    const target = await seedMilestone({ title: "Write the report" });

    const patched = await request("PATCH", `/api/milestones/${target.id}`, {
      done: "yes",
    });

    expect(patched.status).toBe(422);
    expect(String(patched.body.error)).toContain("done");
  });

  it("POST a proof document persists and appears in GET", async () => {
    const target = await seedMilestone({ title: "Attach the evidence" });

    const created = await request("POST", `/api/milestones/${target.id}/documents`, {
      filename: "proof-of-work.pdf",
      text: "everything is green",
    });

    expect(created.status).toBe(200);
    const document = created.body.document as DocumentBody;
    expect(document.filename).toBe("proof-of-work.pdf");
    expect(typeof document.id).toBe("string");

    const fetched = await request("GET", `/api/milestones/${target.id}/documents`);
    expect(fetched.status).toBe(200);
    const documents = fetched.body.documents as DocumentBody[];
    expect(documents.map((d) => d.filename)).toEqual(["proof-of-work.pdf"]);

    const listed = await request("GET", `/api/milestones?day=${DAY}`);
    const inlined = (listed.body as unknown as ListResponse).milestones.find(
      (m) => m.id === target.id,
    );
    expect(inlined?.documents?.map((d) => d.filename)).toEqual([
      "proof-of-work.pdf",
    ]);
  });

  it("requires a session (401 without the bearer token)", async () => {
    const get = await request("GET", "/api/milestones", undefined, {});
    expect(get.status).toBe(401);
    expect(get.body.error).toBe("missing bearer token");

    const post = await request(
      "POST",
      `/api/milestones/${seeded.id}/documents`,
      { filename: "proof.pdf", text: "all unit tests pass" },
      { "content-type": "application/json" },
    );
    expect(post.status).toBe(401);
    expect(post.body.error).toBe("missing bearer token");
  });
});
