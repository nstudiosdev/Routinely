import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, describe, expect, it } from "vitest";
import { issueSession } from "../src/middleware/auth";
import { DEFAULT_MODEL_ID } from "../src/ai/models";
import type { Env } from "../src/env";

// GET /api/models (Task 6) — the registry read the chat model selector lists.
// Same SELF harness pattern as settings_routes.test.ts.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const env = cloudflareEnv as unknown as TestEnv;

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

describe("GET /api/models", () => {
  it("returns the registry shape with both kinds and the ultra default", async () => {
    const response = await SELF.fetch(url("/api/models"), {
      headers: jsonHeaders(),
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      models: Array<{ id: string; label: string; kind: string }>;
      default: string;
    };
    expect(Array.isArray(body.models)).toBe(true);
    expect(body.models.length).toBeGreaterThan(0);
    for (const model of body.models) {
      expect(model.id.length).toBeGreaterThan(0);
      expect(model.label.length).toBeGreaterThan(0);
    }
    // Both capability slots are listed (text + vision).
    expect(new Set(body.models.map((model) => model.kind))).toEqual(
      new Set(["text", "vision"]),
    );
    // The default is the ultra id.
    expect(body.default).toBe(DEFAULT_MODEL_ID);
    expect(body.default).toBe("nvidia/nemotron-3-ultra-550b-a55b");
  });

  it("requires a session (401 without the bearer token)", async () => {
    const response = await SELF.fetch(url("/api/models"), {
      headers: { "content-type": "application/json" },
    });

    expect(response.status).toBe(401);
    expect(((await response.json()) as { error: string }).error).toBe(
      "missing bearer token",
    );
  });
});
