import {
  SELF,
  applyD1Migrations,
  env as cloudflareEnv,
  type D1Migration,
} from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { HttpError, issueSession } from "../src/middleware/auth";
import type { Env } from "../src/env";
import { DEFAULT_MODEL_ID, REGISTRY, resolveModel } from "../src/ai/models";
import { DEFAULT_MODEL } from "../src/ai/gateway";

// Model registry + settings `model` preference (Task 4) — route harness same
// pattern as settings_routes.test.ts; registry assertions are plain unit tests.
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
  };
}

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
): Promise<{ status: number; body: Record<string, unknown> }> {
  const response = await SELF.fetch(url("/api/settings"), {
    method: "PUT",
    headers: jsonHeaders(),
    body: JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? {} : (JSON.parse(text) as Record<string, unknown>),
  };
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

describe("model registry", () => {
  it("REGISTRY contains both text and vision entries", () => {
    const kinds = new Set(REGISTRY.map((spec) => spec.kind));
    expect(kinds).toEqual(new Set(["text", "vision"]));
    // Every entry is a complete, usable spec.
    for (const spec of REGISTRY) {
      expect(spec.id.length).toBeGreaterThan(0);
      expect(spec.label.length).toBeGreaterThan(0);
    }
    // The VL slot from spec §5 is registered as the vision model.
    expect(
      REGISTRY.some(
        (spec) =>
          spec.kind === "vision" &&
          spec.id === "nvidia/nemotron-3.5-super-vl-120b-a12b",
      ),
    ).toBe(true);
  });

  it("resolveModel(undefined) → the default spec", () => {
    const spec = resolveModel(undefined);
    expect(spec.id).toBe(DEFAULT_MODEL_ID);
    expect(spec.kind).toBe("text");
    expect(REGISTRY).toContain(spec);
  });

  // Task 6.5: nemotron-only registry — gemma/mistral/glm are dead (probe
  // evidence in the ledger); `bolt` is the added nemotron text candidate.
  it('resolveModel("nvidia/nemotron-3.5-bolt-e4b") → that spec', () => {
    const spec = resolveModel("nvidia/nemotron-3.5-bolt-e4b");
    expect(spec.id).toBe("nvidia/nemotron-3.5-bolt-e4b");
    expect(spec.kind).toBe("text");
    expect(spec.label.length).toBeGreaterThan(0);
  });

  it('resolveModel("evil/model") throws HttpError 422', () => {
    let caught: unknown;
    try {
      resolveModel("evil/model");
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpError);
    expect((caught as HttpError).status).toBe(422);
    expect((caught as HttpError).message).toBe("unknown model");
  });

  // Task 12-D: the gateway chokepoint keeps its own DEFAULT_MODEL while
  // models.ts drives the settings preference — a future bake-off winner must
  // replace BOTH. Fails loudly on desync.
  it("gateway DEFAULT_MODEL stays in sync with the registry DEFAULT_MODEL_ID", () => {
    expect(DEFAULT_MODEL).toBe(DEFAULT_MODEL_ID);
  });
});

describe("settings model round-trip", () => {
  it("PUT {…hours, model} then GET → both round-trip", async () => {
    const put = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
      model: "nvidia/nemotron-3.5-bolt-e4b",
    });
    expect(put.status).toBe(200);

    const get = await getSettings();
    expect(get.status).toBe(200);
    expect(get.body.settings.availableHoursStart).toBe("07:00");
    expect(get.body.settings.availableHoursEnd).toBe("23:00");
    expect(get.body.settings.model).toBe("nvidia/nemotron-3.5-bolt-e4b");
  });

  it("PUT hours-only → existing model preserved (merge)", async () => {
    // Seed a stored model preference first.
    const seed = await putSettings({
      availableHoursStart: "07:00",
      availableHoursEnd: "23:00",
      model: "nvidia/nemotron-3.5-bolt-e4b",
    });
    expect(seed.status).toBe(200);

    // Hours-only PUT must not clobber the stored model.
    const put = await putSettings({
      availableHoursStart: "08:00",
      availableHoursEnd: "22:00",
    });
    expect(put.status).toBe(200);

    const get = await getSettings();
    expect(get.status).toBe(200);
    expect(get.body.settings.model).toBe("nvidia/nemotron-3.5-bolt-e4b");
    expect(get.body.settings.availableHoursStart).toBe("08:00");
    expect(get.body.settings.availableHoursEnd).toBe("22:00");
  });
});
