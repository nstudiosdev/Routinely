import type { Env } from "../env";
import { DEFAULT_MODEL_ID, REGISTRY } from "../ai/models";
import {
  HttpError,
  requireAuth,
  type Context,
} from "../middleware/auth";

// Helpers ---------------------------------------------------------------------

/** Adapter: router-level `Request` → the minimal `Context` `requireAuth` takes. */
function contextFor(request: Request, env: Env): Context {
  return { req: { header: (name) => request.headers.get(name) }, env };
}

// Route -----------------------------------------------------------------------

/**
 * Model registry read (Task 6), session-protected:
 *
 * - `GET /api/models` → `200 { models: Array<{ id, label, kind }>,
 *        default: string }` — the `REGISTRY` allowlist verbatim plus
 *        `DEFAULT_MODEL_ID`; the chat model selector lists this.
 *
 * `HttpError`s thrown here are mapped to JSON `{ error }` bodies by the
 * router in `src/index.ts`.
 */
export async function handleModels(
  request: Request,
  env: Env,
): Promise<Response> {
  await requireAuth(contextFor(request, env));

  if (request.method !== "GET") throw new HttpError(404, "not found");
  return Response.json({
    models: REGISTRY.map((spec) => ({
      id: spec.id,
      label: spec.label,
      kind: spec.kind,
    })),
    default: DEFAULT_MODEL_ID,
  });
}
