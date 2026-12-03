import type { Env } from "../env";
import { HttpError, issueSession, verifyGoogleIdToken } from "../middleware/auth";

/**
 * `POST /api/auth/session` — exchanges a Google ID token for a session token.
 *
 * Request:  `{ "id_token": "<Google ID token>" }`
 * Response: `{ "session_token": "<HS256 session JWT>" }` (200)
 *           400 when the body is malformed or `id_token` is missing;
 *           401 when the ID token fails verification.
 *
 * Errors are mapped to JSON `{ error }` bodies here so the route is
 * self-contained; the router-level `HttpError` mapping lands with the
 * authenticated task routes.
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

  try {
    const profile = await verifyGoogleIdToken(idToken, env);
    const sessionToken = await issueSession(profile, env);
    return Response.json({ session_token: sessionToken });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
