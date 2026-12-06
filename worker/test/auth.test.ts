import {
  SignJWT,
  decodeJwt,
  decodeProtectedHeader,
  exportJWK,
  generateKeyPair,
} from "jose";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import {
  type Context,
  GOOGLE_JWKS_URL,
  HttpError,
  issueSession,
  requireAuth,
  verifyGoogleIdToken,
} from "../src/middleware/auth";

// Test-only Env: auth functions only read these two secrets.
const SESSION_SECRET = "unit-test-session-secret-0123456789";
const GOOGLE_CLIENT_ID = "unit-test-client.apps.googleusercontent.com";
const env = { SESSION_SECRET, GOOGLE_CLIENT_ID } as unknown as Env;

const JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

interface KeyPair {
  publicKey: CryptoKey;
  privateKey: CryptoKey;
}

let keyA: KeyPair;
let keyB: KeyPair;
/** What the mocked Google JWKS endpoint currently serves. */
let servedJwks: { keys: unknown[] };
let jwksFetches = 0;

beforeAll(async () => {
  keyA = (await generateKeyPair("RS256", { extractable: true })) as KeyPair;
  keyB = (await generateKeyPair("RS256", { extractable: true })) as KeyPair;
  servedJwks = { keys: [await publicJwk(keyA, "key-a")] };

  const realFetch = globalThis.fetch.bind(globalThis);
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    if (String(input) !== JWKS_URL) return realFetch(input);
    jwksFetches += 1;
    return new Response(JSON.stringify(servedJwks), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  });
});

async function publicJwk(pair: KeyPair, kid: string): Promise<Record<string, unknown>> {
  return { ...(await exportJWK(pair.publicKey)), kid, alg: "RS256", use: "sig" };
}

interface GoogleTokenOptions {
  pair: KeyPair;
  kid: string;
  sub?: string;
  email?: string;
  name?: string;
  aud?: string;
  iss?: string;
  /** Seconds from now; negative values produce an already-expired token. */
  expSeconds?: number;
}

async function googleToken(options: GoogleTokenOptions): Promise<string> {
  const claims: Record<string, unknown> = {
    email: options.email ?? "user@example.com",
  };
  if (options.name !== undefined) claims.name = options.name;

  return new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: options.kid })
    .setSubject(options.sub ?? "subject-1")
    .setIssuer(options.iss ?? "https://accounts.google.com")
    .setAudience(options.aud ?? GOOGLE_CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + (options.expSeconds ?? 300))
    .sign(options.pair.privateKey);
}

async function expect401(promise: Promise<unknown>): Promise<void> {
  const error = await promise.then(
    () => null,
    (reason) => reason,
  );
  expect(error).toBeInstanceOf(HttpError);
  expect((error as HttpError).status).toBe(401);
}

function authContext(authorization: string | null): Context {
  return { req: { header: () => authorization }, env };
}

describe("GOOGLE_JWKS_URL", () => {
  it("points at the standard JWKS endpoint ({keys:[...]}) that jose requires", () => {
    // Regression: the legacy oauth2/v1/certs endpoint returns a map
    // {"<kid>": jwk} instead of a JWKS, so jose's createRemoteJWKSet throws
    // JWKSInvalid and every live ID-token verification 401s.
    expect(GOOGLE_JWKS_URL).toBe("https://www.googleapis.com/oauth2/v3/certs");
  });
});

describe("verifyGoogleIdToken", () => {
  it("returns the profile for a valid token", async () => {
    const token = await googleToken({
      pair: keyA,
      kid: "key-a",
      sub: "google-sub-1",
      email: "ada@example.com",
      name: "Ada Lovelace",
    });

    await expect(verifyGoogleIdToken(token, env)).resolves.toEqual({
      sub: "google-sub-1",
      email: "ada@example.com",
      name: "Ada Lovelace",
    });
  });

  it("accepts the bare accounts.google.com issuer", async () => {
    const token = await googleToken({ pair: keyA, kid: "key-a", iss: "accounts.google.com" });

    const profile = await verifyGoogleIdToken(token, env);
    expect(profile.sub).toBe("subject-1");
  });

  it("rejects a token from an unexpected issuer", async () => {
    const token = await googleToken({ pair: keyA, kid: "key-a", iss: "https://evil.example" });

    await expect401(verifyGoogleIdToken(token, env));
  });

  it("rejects an expired token", async () => {
    const token = await googleToken({ pair: keyA, kid: "key-a", expSeconds: -60 });

    await expect401(verifyGoogleIdToken(token, env));
  });

  it("rejects a token minted for another audience", async () => {
    const token = await googleToken({ pair: keyA, kid: "key-a", aud: "other-client" });

    await expect401(verifyGoogleIdToken(token, env));
  });

  it("rejects a garbage token", async () => {
    await expect401(verifyGoogleIdToken("not-a-jwt", env));
  });

  it("refetches the JWKS exactly once on an unknown kid, then succeeds (key rotation)", async () => {
    // The cached JWKS holds only key A so far (served to earlier tests).
    const fetchesBefore = jwksFetches;
    servedJwks = {
      keys: [await publicJwk(keyA, "key-a"), await publicJwk(keyB, "key-b")],
    };

    const rotated = await googleToken({
      pair: keyB,
      kid: "key-b",
      sub: "rotated-user",
    });
    const profile = await verifyGoogleIdToken(rotated, env);

    expect(profile.sub).toBe("rotated-user");
    expect(jwksFetches).toBe(fetchesBefore + 1); // exactly ONE refetch

    // A known kid still verifies from cache — no extra fetch.
    const cached = await googleToken({ pair: keyA, kid: "key-a" });
    await verifyGoogleIdToken(cached, env);
    expect(jwksFetches).toBe(fetchesBefore + 1);
  });
});

describe("issueSession", () => {
  it("signs an HS256 session JWT with a 7-day expiry", async () => {
    const token = await issueSession(
      { sub: "google-sub-1", email: "ada@example.com", name: "Ada" },
      env,
    );

    expect(decodeProtectedHeader(token).alg).toBe("HS256");
    const claims = decodeJwt(token);
    expect(claims.sub).toBe("google-sub-1");
    expect(claims.email).toBe("ada@example.com");
    expect(claims.name).toBe("Ada");
    expect(claims.exp! - claims.iat!).toBe(SESSION_TTL_SECONDS);
  });
});

describe("requireAuth", () => {
  it("returns the session for a valid bearer token", async () => {
    const token = await issueSession(
      { sub: "google-sub-1", email: "ada@example.com" },
      env,
    );

    const session = await requireAuth(authContext(`Bearer ${token}`));
    expect(session.sub).toBe("google-sub-1");
    expect(session.email).toBe("ada@example.com");
    expect(session.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("throws HttpError 401 when the Authorization header is missing", async () => {
    await expect401(requireAuth(authContext(null)));
  });

  it("throws HttpError 401 for a malformed session JWT", async () => {
    await expect401(requireAuth(authContext("Bearer not-a-jwt")));
  });

  it("throws HttpError 401 for an expired session JWT", async () => {
    const expired = await new SignJWT({ email: "ada@example.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("google-sub-1")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 300)
      .sign(new TextEncoder().encode(SESSION_SECRET));

    await expect401(requireAuth(authContext(`Bearer ${expired}`)));
  });
});
