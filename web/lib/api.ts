import { getToken, clearToken } from "./token-store.ts";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// Thin typed fetch client. `path` is the worker route (e.g.
// "/routines/latest"); the `/api` prefix is rewrite-proxied to the worker
// by next.config.ts, so the browser stays same-origin (no CORS anywhere).
// A 401 clears the session token and emits `auth:unauthorized` on `window`
// (Task 3 listens for it to land on /login without a redirect loop).
// A 204/empty body carries no JSON, so it resolves `undefined` instead of
// calling `response.json()` (which throws on no content): `apiRequest<void>`
// is the single pattern for all no-body routes (DELETE, accept).
export async function apiRequest<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  opts?: RequestInit,
): Promise<T> {
  const headers = new Headers(opts?.headers);
  headers.set("Content-Type", "application/json");
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`/api${path}`, {
    ...opts,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data: unknown =
    typeof response.text === "function"
      ? await readJsonBody(response)
      : ((await response.json()) as unknown);

  if (!response.ok) {
    if (response.status === 401) {
      clearToken();
      if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }
    let message = `Request failed with status ${response.status}`;
    if (typeof data === "object" && data !== null && "error" in data) {
      const detail = (data as { error: unknown }).error;
      if (typeof detail === "string" && detail.length > 0) message = detail;
    }
    throw new ApiError(message, response.status);
  }
  return data as T;
}

/**
 * Parses the JSON body, or `undefined` when the response carries no content
 * (204, `content-length: 0`, or an empty body — `response.json()` throws on
 * all three). A corrupt body on a success response re-throws the SyntaxError
 * exactly as before; on an error response it resolves `undefined` so the
 * caller gets the status-derived `ApiError` (the old direct-fetch precedent).
 */
async function readJsonBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  if (response.headers.get("content-length") === "0") return undefined;
  const text = await response.text();
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (response.ok) throw error;
    return undefined;
  }
}
