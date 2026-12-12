import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { DEFAULT_MODEL_ID } from "../src/ai/models";
import type { Env } from "../src/env";

// GET/PUT /api/settings (Task 11) — same harness pattern as tasks_routes.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

let authHeader: string;

function url(path: string): string {
  return `https://example.com${path}`;
}

function jsonHeaders(): Record<string, string> {
  return { "content-type": "application/json", Authorization: authHeader };
}

interface SettingsBody {
  settings: {
    availableHoursStart: string;
    availableHoursEnd: string;
    model: string;
    age: number | null;
    chronotype: string | null;
    sleepStart: string;
    sleepEnd: string;
    peakStart: string;
    peakEnd: string;
  };
}

/** The full GET shape for a profile with nothing stored. */
const EMPTY_PROFILE = {
  age: null,
  chronotype: null,
  sleepStart: "",
  sleepEnd: "",
  peakStart: "",
  peakEnd: "",
};

async function getSettings(): Promise<{ status: number; body: SettingsBody }> {
  const response = await SELF.fetch(url("/api/settings"), {
    headers: jsonHeaders(),
  });
  return {
    status: response.status,
    body: (await response.json()) as SettingsBody,
  };
}

async function putSettings(
  body: unknown,
  headers: Record<string, string> = jsonHeaders(),
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(url("/api/settings"), {
    method: "PUT",
    headers,
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
}

/** Raw `profiles.settings` JSON for the session's subject (null = no row). */
async function storedSettings(): Promise<string | null> {
  const row = await env.DB.prepare(
    "SELECT settings FROM profiles WHERE google_sub = ?",
  )
    .bind("google-sub-1")
    .first<{ settings: string }>();
  return row?.settings ?? null;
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
  await env.DB.prepare("DELETE FROM profiles").run();
});

describe("GET/PUT /api/settings", () => {
  it("requires a session (401 without the bearer token)", async () => {
    const get = await SELF.fetch(url("/api/settings"));
    expect(get.status).toBe(401);
    expect(((await get.json()) as { error: string }).error).toBe(
      "missing bearer token",
    );

    const put = await putSettings(
      { availableHoursStart: "07:00", availableHoursEnd: "23:00" },
      { "content-type": "application/json" },
    );
    expect(put.status).toBe(401);
    expect(put.body.error).toBe("missing bearer token");
  });

  it("GET with no profile row → 200 with an empty (unset) window", async () => {
    const result = await getSettings();

    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      settings: {
        availableHoursStart: "",
        availableHoursEnd: "",
        model: DEFAULT_MODEL_ID,
        ...EMPTY_PROFILE,
      },
    });
  });

  it("roundtrip: PUT valid HH:MM → 200, GET reflects it, row lands in profiles", async () => {
    const put = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
    });
    expect(put.status).toBe(200);
    expect(put.body).toEqual({
      settings: {
        availableHoursStart: "07:00",
        availableHoursEnd: "23:00",
        model: DEFAULT_MODEL_ID,
        ...EMPTY_PROFILE,
      },
    });

    const get = await getSettings();
    expect(get.status).toBe(200);
    expect(get.body).toEqual({
      settings: {
        availableHoursStart: "07:00",
        availableHoursEnd: "23:00",
        model: DEFAULT_MODEL_ID,
        ...EMPTY_PROFILE,
      },
    });

    // The row is keyed by the session's subject — one profile per user.
    const stored = JSON.parse((await storedSettings()) ?? "{}") as Record<
      string,
      unknown
    >;
    expect(stored.availableHoursStart).toBe("07:00");
    expect(stored.availableHoursEnd).toBe("23:00");
  });

  it("PUT preserves unrelated settings keys already stored", async () => {
    await env.DB.prepare(
      `INSERT INTO profiles (id, google_sub, settings)
       VALUES (?, ?, ?)`,
    )
      .bind("profile-1", "google-sub-1", JSON.stringify({ theme: "dark" }))
      .run();

    const put = await putSettings({
      availableHoursStart: "08:30",
      availableHoursEnd: "22:00",
    });
    expect(put.status).toBe(200);

    const stored = JSON.parse((await storedSettings()) ?? "{}") as Record<
      string,
      unknown
    >;
    expect(stored.theme).toBe("dark"); // untouched
    expect(stored.availableHoursStart).toBe("08:30");
    expect(stored.availableHoursEnd).toBe("22:00");
  });

  it("roundtrips the chronotype profile and keeps it on an hours-only PUT", async () => {
    const put = await putSettings({
      availableHoursStart: "08:30",
      availableHoursEnd: "23:00",
      age: 16,
      chronotype: "night_owl",
      sleepStart: "00:30",
      sleepEnd: "09:00",
      peakStart: "17:30",
      peakEnd: "22:00",
    });
    expect(put.status).toBe(200);
    const putBody = put.body as { settings: Record<string, unknown> };
    expect(putBody.settings).toMatchObject({
      age: 16,
      chronotype: "night_owl",
      sleepStart: "00:30",
      sleepEnd: "09:00",
    });

    // The Account form's hours-only save must not clear the profile.
    await putSettings({
      availableHoursStart: "09:00",
      availableHoursEnd: "22:00",
    });
    const get = await getSettings();
    expect(get.body.settings).toMatchObject({
      age: 16,
      chronotype: "night_owl",
      sleepStart: "00:30",
      sleepEnd: "09:00",
      availableHoursStart: "09:00",
      availableHoursEnd: "22:00",
    });
  });

  it("clears the fixed windows when a flexible profile sends null", async () => {
    await putSettings({
      availableHoursStart: "09:45",
      availableHoursEnd: "23:00",
      age: 20,
      chronotype: "night_owl",
      sleepStart: "01:45",
      sleepEnd: "09:45",
      peakStart: "17:45",
      peakEnd: "20:45",
    });

    const cleared = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
      age: 20,
      chronotype: "custom",
      sleepStart: null,
      sleepEnd: null,
      peakStart: null,
      peakEnd: null,
    });
    expect(cleared.status).toBe(200);

    const get = await getSettings();
    expect(get.body.settings).toMatchObject({
      chronotype: "custom",
      sleepStart: "",
      sleepEnd: "",
      peakStart: "",
      peakEnd: "",
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
    });
  });

  it("rejects an out-of-band age and an unknown chronotype with 422", async () => {
    const badAge = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
      age: 9,
    });
    expect(badAge.status).toBe(422);
    expect(String(badAge.body.error)).toContain("age");

    const badChronotype = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
      chronotype: "morning_person",
    });
    expect(badChronotype.status).toBe(422);
    expect(String(badChronotype.body.error)).toContain("chronotype");
  });

  it("PUT rejects a non-HH:MM value with 422 naming the field", async () => {
    const put = await putSettings({
      availableHoursStart: "7am",
      availableHoursEnd: "23:00",
    });

    expect(put.status).toBe(422);
    expect(String(put.body.error)).toContain("availableHoursStart");
    // Nothing persisted on a rejected body.
    expect(await storedSettings()).toBeNull();
  });

  it("PUT rejects an out-of-range time and a missing field with 422", async () => {
    const badClock = await putSettings({
      availableHoursStart: "25:00",
      availableHoursEnd: "23:00",
    });
    expect(badClock.status).toBe(422);
    expect(String(badClock.body.error)).toContain("availableHoursStart");

    const missing = await putSettings({ availableHoursStart: "07:00" });
    expect(missing.status).toBe(422);
    expect(String(missing.body.error)).toContain("availableHoursEnd");

    expect(await storedSettings()).toBeNull();
  });

  it("OPTIONS preflight for /api/settings allows PUT (browser app)", async () => {
    const response = await SELF.fetch(url("/api/settings"), {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:12345" },
    });

    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:12345",
    );
    expect(response.headers.get("access-control-allow-methods")).toContain(
      "PUT",
    );
  });
});
