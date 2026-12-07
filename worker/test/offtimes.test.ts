import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";

// GET/POST/PATCH/DELETE /api/offtimes (plan Task 2) — same harness pattern as
// settings_routes.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface FixedEventBody {
  id: string;
  title: string;
  recurRule: string;
  startTime: string;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
}

interface FixedEventResponse {
  fixedEvent: FixedEventBody;
}

interface FixedEventListResponse {
  fixedEvents: FixedEventBody[];
}

async function getOfftimes(
  headers: Record<string, string> = jsonHeaders(),
): Promise<{ status: number; body: FixedEventListResponse }> {
  const response = await SELF.fetch(url("/api/offtimes"), { headers });
  return {
    status: response.status,
    body: (await response.json()) as FixedEventListResponse,
  };
}

async function postOfftime(
  body: unknown,
  headers: Record<string, string> = jsonHeaders(),
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(url("/api/offtimes"), {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function patchOfftime(
  id: string,
  body: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(url(`/api/offtimes/${id}`), {
    method: "PATCH",
    headers: jsonHeaders(),
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

async function deleteOfftime(id: string): Promise<{ status: number }> {
  const response = await SELF.fetch(url(`/api/offtimes/${id}`), {
    method: "DELETE",
    headers: jsonHeaders(),
  });
  return { status: response.status };
}

const validBody = {
  title: "Gym",
  recurRule: "FREQ=WEEKLY;BYDAY=MO,WE",
  startTime: "07:00",
  durationMinutes: 60,
};

/** Creates one fixed event and returns its record. */
async function createOfftime(body: unknown = validBody): Promise<FixedEventBody> {
  const created = await postOfftime(body);
  expect(created.status).toBe(201);
  return (created.body as unknown as FixedEventResponse).fixedEvent;
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  const sessionToken = await issueSession(
    { sub: "google-sub-1", email: "ada@example.com" },
    env,
  );
  authHeader = `Bearer ${sessionToken}`;
});

describe("off-timings routes (/api/offtimes)", () => {
  it("POST creates a fixed event → 201 echoing the record", async () => {
    const created = await postOfftime({
      ...validBody,
      bufferBeforeMinutes: 15,
      bufferAfterMinutes: 5,
    });

    expect(created.status).toBe(201);
    const fixedEvent = (created.body as unknown as FixedEventResponse).fixedEvent;
    expect(fixedEvent.title).toBe("Gym");
    expect(fixedEvent.recurRule).toBe("FREQ=WEEKLY;BYDAY=MO,WE");
    expect(fixedEvent.startTime).toBe("07:00");
    expect(fixedEvent.durationMinutes).toBe(60);
    expect(fixedEvent.bufferBeforeMinutes).toBe(15);
    expect(fixedEvent.bufferAfterMinutes).toBe(5);
    expect(typeof fixedEvent.id).toBe("string");
    expect(fixedEvent.id.length).toBeGreaterThan(0);
  });

  it("GET lists a created fixed event", async () => {
    const created = await createOfftime();

    const listed = await getOfftimes();
    expect(listed.status).toBe(200);
    expect(
      listed.body.fixedEvents.some((event) => event.id === created.id),
    ).toBe(true);
  });

  it("PATCH title/startTime → 200 with the merged record", async () => {
    const created = await createOfftime();

    const patched = await patchOfftime(created.id, {
      title: "Yoga",
      startTime: "08:15",
    });

    expect(patched.status).toBe(200);
    const fixedEvent = (patched.body as unknown as FixedEventResponse).fixedEvent;
    expect(fixedEvent.id).toBe(created.id);
    expect(fixedEvent.title).toBe("Yoga");
    expect(fixedEvent.startTime).toBe("08:15");
    // Untouched fields survive the partial update.
    expect(fixedEvent.durationMinutes).toBe(60);
    expect(fixedEvent.recurRule).toBe(validBody.recurRule);

    const listed = await getOfftimes();
    const stored = listed.body.fixedEvents.find((event) => event.id === created.id);
    expect(stored?.title).toBe("Yoga");
    expect(stored?.startTime).toBe("08:15");
  });

  it("PATCH rejects an invalid startTime → 422", async () => {
    const created = await createOfftime();

    const patched = await patchOfftime(created.id, { startTime: "7am" });

    expect(patched.status).toBe(422);
    expect(String(patched.body.error)).toContain("startTime");
  });

  it("DELETE → 204 and the event no longer appears in GET", async () => {
    const created = await createOfftime();

    const deleted = await deleteOfftime(created.id);
    expect(deleted.status).toBe(204);

    const listed = await getOfftimes();
    expect(
      listed.body.fixedEvents.some((event) => event.id === created.id),
    ).toBe(false);
  });

  it("DELETE of an unknown id → 404", async () => {
    const created = await createOfftime();
    await deleteOfftime(created.id);

    const again = await deleteOfftime(created.id);
    expect(again.status).toBe(404);
  });

  it("POST with a recurRule that parses to 0 days → 422", async () => {
    const created = await postOfftime({
      ...validBody,
      recurRule: "FREQ=WEEKLY;BYDAY=XX", // names no valid weekday
    });

    expect(created.status).toBe(422);
    expect(String(created.body.error)).toContain("recurRule");
  });

  it("requires a session (401 without the bearer token)", async () => {
    const get = await SELF.fetch(url("/api/offtimes"));
    expect(get.status).toBe(401);
    expect(((await get.json()) as { error: string }).error).toBe(
      "missing bearer token",
    );

    const post = await postOfftime(validBody, { "content-type": "application/json" });
    expect(post.status).toBe(401);
    expect(post.body.error).toBe("missing bearer token");
  });
});
