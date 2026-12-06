import { SignJWT, createRemoteJWKSet, jwtVerify, type RemoteJWKSet } from "jose";
import type { Env } from "../env";

// Errors ----------------------------------------------------------------------

/** Error carrying an HTTP status; the router maps it to a JSON `{ error }` body. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = "HttpError";
    this.status = status;
  }
}

// Types -----------------------------------------------------------------------

export interface GoogleProfile {
  sub: string;
  email: string;
  name?: string;
}

export interface Session {
  sub: string;
  email: string;
  name?: string;
  exp: number;
}

/** Minimal request context consumed by `requireAuth` (router-owned shape). */
export interface Context {
  req: { header(name: string): string | null };
  env: Env;
}

// Google ID token verification -------------------------------------------------

// Use the STANDARD JWKS endpoint: jose's createRemoteJWKSet requires the
// standard JWKS shape {"keys": [...]}. The legacy oauth2/v1/certs endpoint
// returns a map {"<kid>": jwk} instead, which makes jose throw JWKSInvalid
// ("JSON Web Key Set malformed") before key matching — every verification
// would then 401.
export const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];

// One remote JWKS per isolate: jose caches the fetched keys in-memory
// (cacheMaxAge, default 10 min). cooldownDuration 0 means an unknown `kid` —
// Google rotating its signing keys — triggers an immediate refetch instead of
// failing for jose's default 30 s cooldown; jose refetches exactly once and
// retries the key lookup before surfacing an error.
let googleJwks: RemoteJWKSet | undefined;

function getGoogleJwks(): RemoteJWKSet {
  googleJwks ??= createRemoteJWKSet(new URL(GOOGLE_JWKS_URL), { cooldownDuration: 0 });
  return googleJwks;
}

/**
 * Verifies a Google ID token (RS256 against Google's JWKS, `aud` = the
 * configured OAuth client, `iss` ∈ Google's two issuer forms, `exp` not passed).
 * Throws `HttpError(401)` for anything invalid — callers never see jose errors.
 */
export async function verifyGoogleIdToken(idToken: string, env: Env): Promise<GoogleProfile> {
  try {
    const { payload } = await jwtVerify(idToken, getGoogleJwks(), {
      issuer: GOOGLE_ISSUERS,
      audience: env.GOOGLE_CLIENT_ID,
      algorithms: ["RS256"],
    });

    const { sub, email, name } = payload;
    if (typeof sub !== "string" || typeof email !== "string") {
      throw new HttpError(401, "id token missing sub or email claim");
    }
    return typeof name === "string" ? { sub, email, name } : { sub, email };
  } catch (error) {
    throw error instanceof HttpError ? error : new HttpError(401, "invalid id token");
  }
}

// Sessions --------------------------------------------------------------------

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

/** Issues the HS256 session JWT (7-day expiry) signed with `SESSION_SECRET`. */
export async function issueSession(profile: GoogleProfile, env: Env): Promise<string> {
  const claims: Record<string, unknown> = { email: profile.email };
  if (profile.name !== undefined) claims.name = profile.name;

  return new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(profile.sub)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS)
    .sign(new TextEncoder().encode(env.SESSION_SECRET));
}

/**
 * Reads `Authorization: Bearer <session>` from the context and verifies the
 * session JWT. Throws `HttpError(401)` on a missing header or an invalid,
 * malformed, or expired token.
 */
export async function requireAuth(c: Context): Promise<Session> {
  const header = c.req.header("Authorization");
  const token = header !== null ? /^Bearer\s+(.+)$/i.exec(header)?.[1] : undefined;
  if (!token) throw new HttpError(401, "missing bearer token");

  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(c.env.SESSION_SECRET), {
      algorithms: ["HS256"],
    });

    const { sub, email, name, exp } = payload;
    if (typeof sub !== "string" || typeof email !== "string" || typeof exp !== "number") {
      throw new HttpError(401, "malformed session token");
    }
    return typeof name === "string" ? { sub, email, name, exp } : { sub, email, exp };
  } catch (error) {
    throw error instanceof HttpError ? error : new HttpError(401, "invalid session token");
  }
}
