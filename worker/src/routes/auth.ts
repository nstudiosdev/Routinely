import type { Env } from "../env";
import { issueSession, verifyGoogleIdToken } from "../middleware/auth";

/**
 * `POST /api/auth/session` — exchanges a Google ID token for a session token.
 *
 * Request:  `{ "id_token": "<Google ID token>" }`
 * Response: `{ "session_token": "<HS256 session JWT>" }` (200)
 *           400 when the body is malformed or `id_token` is missing;
 *           401 when the ID token fails verification.
 *
 * `HttpError`s propagate to the router, which maps them to JSON `{ error }`
 * bodies — one mechanism owns error shaping.
 */
export async function handleAuthSession(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const idToken =
    typeof body === "object" && body !== null
      ? (body as { id_token?: unknown }).id_token
      : undefined;
  if (typeof idToken !== "string" || idToken.length === 0) {
    return Response.json({ error: "id_token is required" }, { status: 400 });
  }

  const profile = await verifyGoogleIdToken(idToken, env);
  const sessionToken = await issueSession(profile, env);
  return Response.json({ session_token: sessionToken });
}

/**
 * `POST /api/dev/session` — dev-only auth bypass (Task 21).
 *
 * Exists ONLY when `env.DEV_AUTH === "1"`; any other value (unset, "0",
 * "true", …) returns the router's plain 404 so the route is indistinguishable
 * from a non-existent one (fail closed). When enabled it issues a session for
 * the fixed local identity — no Google round-trip, no request body.
 *
 * NEVER enable `DEV_AUTH` in a deployed environment.
 */
export async function handleDevSession(_request: Request, env: Env): Promise<Response> {
  if (env.DEV_AUTH !== "1") {
    return new Response("Not Found", { status: 404 });
  }

  const sessionToken = await issueSession(
    { sub: "dev-user", email: "dev@local", name: "Dev" },
    env,
  );
  return Response.json({ session_token: sessionToken });
}
