import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { apiRequest, ApiError } from "./api.ts";
import { setToken, getToken, clearToken } from "./token-store.ts";

type FetchStub = (url: string, init?: { headers?: unknown }) => Promise<Response>;

const realFetch = globalThis.fetch;

function stubFetch(handler: FetchStub): void {
  (globalThis as unknown as { fetch: FetchStub }).fetch = handler;
}

function jsonResponse(body: unknown, status: number): Response {
  return Response.json(body, { status });
}

describe("apiRequest", () => {
  const seen: Array<{ url: string; init?: { headers?: unknown } }> = [];
  let events: string[] = [];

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
    stubFetch(async (url: string, init?: { headers?: unknown }) => {
      seen.push({ url, init });
      return jsonResponse({ ok: true, hello: "world" }, 200);
    });
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete (globalThis as unknown as { window?: unknown }).window;
    clearToken();
  });

  it("attaches the bearer header when a token is set", async () => {
    setToken("test-token-123");
    const data = await apiRequest<{ ok: boolean; hello: string }>(
      "GET",
      "/routines/latest",
    );
    assert.deepEqual(data, { ok: true, hello: "world" });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].url, "/api/routines/latest");
    const headers = new Headers(seen[0].init?.headers as HeadersInit);
    assert.equal(headers.get("Authorization"), "Bearer test-token-123");
  });

  it("throws ApiError with status for { error } bodies", async () => {
    stubFetch(async () => jsonResponse({ error: "no open slot this week" }, 422));
    try {
      await apiRequest("POST", "/routines/x/blocks/y", { day: 1 });
      assert.fail("expected apiRequest to throw ApiError");
    } catch (err) {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 422);
      assert.equal(err.message, "no open slot this week");
    }
  });

  it("clears the token and emits auth:unauthorized on 401", async () => {
    setToken("stale-token");
    stubFetch(async () => jsonResponse({ error: "unauthorized" }, 401));
    try {
      await apiRequest("GET", "/routines/latest");
      assert.fail("expected apiRequest to throw on 401");
    } catch (err) {
      assert.ok(err instanceof ApiError);
      assert.equal(err.status, 401);
    }
    assert.equal(getToken(), null);
    assert.deepEqual(events, ["auth:unauthorized"]);
  });
});
