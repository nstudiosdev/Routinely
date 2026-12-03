import { SELF } from "cloudflare:test";
import { SignJWT, decodeJwt, exportJWK, generateKeyPair } from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";

// Test-only secrets: must match the bindings injected in vitest.config.ts so
// the worker running under SELF can verify tokens and sign sessions.
const SESSION_SECRET = "route-test-session-secret-0123456789";
const GOOGLE_CLIENT_ID = "route-test-client.apps.googleusercontent.com";
const env = { SESSION_SECRET, GOOGLE_CLIENT_ID } as unknown as Env;

const JWKS_URL = "https://www.googleapis.com/oauth2/v1/certs";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

let signingKey: CryptoKey;
let servedJwks: { keys: unknown[] };

beforeAll(async () => {
  const pair = (await generateKeyPair("RS256", { extractable: true })) as {
    publicKey: CryptoKey;
    privateKey: CryptoKey;
  };
  signingKey = pair.privateKey;
  servedJwks = {
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: "route-key", alg: "RS256", use: "sig" }],
  };

  // SELF runs the worker in the same isolate as this test, so stubbing the
  // global fetch intercepts jose's JWKS lookup — no real Google call.
  const realFetch = globalThis.fetch.bind(globalThis);
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    if (String(input) !== JWKS_URL) return realFetch(input);
    return new Response(JSON.stringify(servedJwks), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
});

async function googleIdToken(overrides: { expSeconds?: number } = {}): Promise<string> {
  return new SignJWT({ email: "ada@example.com", name: "Ada Lovelace" })
    .setProtectedHeader({ alg: "RS256", kid: "route-key" })
    .setSubject("google-sub-1")
    .setIssuer("https://accounts.google.com")
    .setAudience(env.GOOGLE_CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + (overrides.expSeconds ?? 300))
    .sign(signingKey);
}

async function postSession(idToken: unknown): Promise<Response> {
  return SELF.fetch("https://example.com/api/auth/session", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id_token: idToken }),
  });
}

describe("POST /api/auth/session", () => {
  it("valid Google id token → 200 { session_token } (HS256, 7-day expiry)", async () => {
    const response = await postSession(await googleIdToken());

    expect(response.status).toBe(200);
    const body = (await response.json()) as { session_token?: unknown };
    expect(typeof body.session_token).toBe("string");

    const claims = decodeJwt(body.session_token as string);
    expect(claims.sub).toBe("google-sub-1");
    expect(claims.email).toBe("ada@example.com");
    expect(claims.exp! - claims.iat!).toBe(SESSION_TTL_SECONDS);
  });

  it("invalid id token → 401 { error }", async () => {
    const response = await postSession("not-a-jwt");

    expect(response.status).toBe(401);
    const body = (await response.json()) as { error?: unknown };
    expect(typeof body.error).toBe("string");
  });

  it("missing id_token field → 400 { error }", async () => {
    const response = await SELF.fetch("https://example.com/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: unknown };
    expect(typeof body.error).toBe("string");
  });
});
