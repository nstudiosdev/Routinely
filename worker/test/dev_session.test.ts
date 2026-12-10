import { SELF } from "cloudflare:test";
import { decodeJwt } from "jose";
import { describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import worker from "../src/index";

// POST /api/dev/session (Task 21) — dev-only auth bypass.
//
// Fail-closed contract: the route exists ONLY when `DEV_AUTH === "1"`.
// Anything else (unset, "0", "true", "") must be indistinguishable from a
// non-existent route: 404.
//
// Both directions call the exported worker handler directly with an explicit
// env: SELF's bindings come from wrangler.toml + the developer's .dev.vars
// (which enables the flag locally and is absent on CI), so SELF cannot give a
// deterministic answer about DEV_AUTH. The issued token is still verified
// end-to-end through SELF's protected GET /api/models under the same
// SESSION_SECRET.

const baseEnv = {
  SESSION_SECRET: "route-test-session-secret-0123456789",
  GOOGLE_CLIENT_ID: "route-test-client.apps.googleusercontent.com",
} as unknown as Env;

// The fetch handler never touches ctx; a cast keeps the test dependency-free.
const ctx = {} as ExecutionContext;

function devSessionRequest(): Request {
  // No body, no content-type — the brief requires the route to work without one.
  return new Request("https://example.com/api/dev/session", { method: "POST" });
}

describe("POST /api/dev/session", () => {
  it("fails closed: DEV_AUTH unset → 404 (real router, explicit env)", async () => {
    // baseEnv has no DEV_AUTH key at all — a deployment without the flag.
    const response = await worker.fetch(devSessionRequest(), baseEnv, ctx);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not Found");
  });

  it('fails closed: DEV_AUTH is anything but exactly "1" → 404', async () => {
    for (const value of [undefined, "", "0", "true", "yes", " 1"]) {
      const response = await worker.fetch(
        devSessionRequest(),
        { ...baseEnv, DEV_AUTH: value } as Env,
        ctx,
      );
      expect(response.status).toBe(404);
    }
  });

  it('DEV_AUTH=1 → 200 { session_token }, valid HS256 session, no body required', async () => {
    const response = await worker.fetch(
      devSessionRequest(),
      { ...baseEnv, DEV_AUTH: "1" } as Env,
      ctx,
    );

    expect(response.status).toBe(200);
    const body = (await response.json()) as { session_token?: unknown };
    expect(typeof body.session_token).toBe("string");
    const token = body.session_token as string;

    const claims = decodeJwt(token);
    expect(claims.sub).toBe("dev-user");
    expect(claims.email).toBe("dev@local");
    expect(claims.name).toBe("Dev");
    expect(claims.iat).toBeTypeOf("number");
    expect(claims.exp).toBeGreaterThan(claims.iat!);

    // The token is accepted by the real auth path (the SELF worker verifies
    // it with the same SESSION_SECRET): GET /api/models is session-protected.
    const models = await SELF.fetch("https://example.com/api/models", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(models.status).toBe(200);
  });
});
