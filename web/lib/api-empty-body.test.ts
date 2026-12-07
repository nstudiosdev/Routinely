// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiRequest, ApiError } from "./api.ts";
import { deleteTask } from "./api-tasks.ts";
import { deleteOfftime } from "./api-offtimes.ts";
import { acceptRoutine } from "./api-routine.ts";
import { setToken, getToken, clearToken } from "./token-store.ts";

// Empty-body guard (Task 10 root fix): 204/empty responses resolve void
// instead of throwing inside `response.json()`. The three former direct-fetch
// copies (`deleteTask`, `deleteOfftime`, `acceptRoutine`) ride this same
// guarded path, so their 204/bearer/401/`{error}` behavior is pinned here.

const realFetch = globalThis.fetch;

const seen: Array<{ url: string; method: string; headers: Headers }> = [];
let events: string[] = [];

function stubFetch(response: Response): void {
  seen.length = 0;
  (globalThis as unknown as { fetch: unknown }).fetch = vi.fn(
    async (url: unknown, init?: { method?: string; headers?: unknown }) => {
      seen.push({
        url: String(url),
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers as HeadersInit),
      });
      return response;
    },
  );
}

beforeEach(() => {
  seen.length = 0;
  events = [];
  clearToken();
  (globalThis as unknown as { window: unknown }).window = {
    dispatchEvent(event: { type: string }): boolean {
      events.push(event.type);
      return true;
    },
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete (globalThis as unknown as { window?: unknown }).window;
  clearToken();
  vi.restoreAllMocks();
});

describe("api empty-body guard", () => {
  it("204 resolves void instead of throwing on response.json()", async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(apiRequest<void>("DELETE", "/tasks/t-1")).resolves.toBeUndefined();
  });

  it("200 with content-length 0 resolves void", async () => {
    stubFetch(
      new Response("", { status: 200, headers: { "content-length": "0" } }),
    );
    await expect(apiRequest<void>("POST", "/routines/r-1/accept")).resolves.toBeUndefined();
  });

  it("200 with an empty body and no content-length resolves void", async () => {
    stubFetch(new Response("", { status: 200 }));
    await expect(apiRequest<void>("DELETE", "/offtimes/o-1")).resolves.toBeUndefined();
  });

  it("401 with an empty body still clears the token and emits auth:unauthorized", async () => {
    setToken("stale-token");
    stubFetch(new Response("", { status: 401 }));
    const failure = await apiRequest<void>("DELETE", "/tasks/t-1").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(401);
    expect(getToken()).toBeNull();
    expect(events).toEqual(["auth:unauthorized"]);
  });

  it("JSON {error} extraction is unchanged for non-empty bodies", async () => {
    stubFetch(
      new Response(JSON.stringify({ error: "no open slot this week" }), {
        status: 422,
        headers: { "content-type": "application/json" },
      }),
    );
    const failure = await apiRequest("POST", "/routines/x/blocks/y", {
      day: 1,
    }).then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(422);
    expect((failure as ApiError).message).toBe("no open slot this week");
  });
});

describe("consolidated no-body callers", () => {
  it("deleteTask rides the guarded path: DELETE + bearer, 204 resolves", async () => {
    setToken("tok-1");
    stubFetch(new Response(null, { status: 204 }));
    await expect(deleteTask("t-1")).resolves.toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe("/api/tasks/t-1");
    expect(seen[0].method).toBe("DELETE");
    expect(seen[0].headers.get("Authorization")).toBe("Bearer tok-1");
  });

  it("deleteOfftime rides the guarded path: DELETE + bearer, 204 resolves", async () => {
    setToken("tok-2");
    stubFetch(new Response(null, { status: 204 }));
    await expect(deleteOfftime("o-1")).resolves.toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe("/api/offtimes/o-1");
    expect(seen[0].method).toBe("DELETE");
    expect(seen[0].headers.get("Authorization")).toBe("Bearer tok-2");
  });

  it("acceptRoutine rides the guarded path: POST + bearer, 204 resolves", async () => {
    setToken("tok-3");
    stubFetch(new Response(null, { status: 204 }));
    await expect(acceptRoutine("r-1")).resolves.toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe("/api/routines/r-1/accept");
    expect(seen[0].method).toBe("POST");
    expect(seen[0].headers.get("Authorization")).toBe("Bearer tok-3");
  });

  it("deleteTask surfaces JSON {error} bodies as ApiError", async () => {
    stubFetch(
      new Response(JSON.stringify({ error: "unknown task id" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      }),
    );
    const failure = await deleteTask("missing").then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(ApiError);
    expect((failure as ApiError).status).toBe(404);
    expect((failure as ApiError).message).toBe("unknown task id");
  });
});
