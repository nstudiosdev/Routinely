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

  const data: unknown = await response.json();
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
