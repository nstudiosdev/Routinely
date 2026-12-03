import { env as cloudflareEnv } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import { type ModelRequest, RateLimitedError, callModel } from "../src/ai/gateway";

// Test-only Env: the gateway reads CACHE (KV binding from wrangler.toml) and
// NIM_API_KEY (dummy literal -- fetch is mocked, no real NIM call ever happens).
const env = {
  CACHE: cloudflareEnv.CACHE,
  NIM_API_KEY: "unit-test-nim-key",
} as unknown as Env;

const NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const GATEWAY_URL = "https://gateway.example/openai/chat/completions";
const OK_CONTENT = "mocked completion";

// The rate-limit bucket is module-level state shared by every test in this
// file. Pin Date.now() to a distinct epoch-minute per test so each case gets a
// fresh 40-permit window and no test can straddle a real minute boundary.
const BASE_TIME = Date.now();
let minuteOffset = 0;

let upstreamFetches: { url: string; init?: RequestInit }[];
let respondWith: () => Response;

function okResponse(): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content: OK_CONTENT } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  minuteOffset += 1;
  vi.spyOn(Date, "now").mockReturnValue(BASE_TIME + minuteOffset * 60_000);

  upstreamFetches = [];
  respondWith = okResponse;
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    upstreamFetches.push({ url: String(input), init });
    return respondWith();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("callModel - the single rate-limited NIM chokepoint", () => {
  it("serves 40 calls per window, rejects the 41st with RateLimitedError, 40 upstream fetches", async () => {
    const results: string[] = [];
    for (let i = 0; i < 40; i++) {
      results.push(await callModel({ messages: [{ role: "user", content: `prompt ${i}` }] }, env));
    }

    expect(results).toEqual(Array.from({ length: 40 }, () => OK_CONTENT));
    expect(upstreamFetches).toHaveLength(40);
    expect(upstreamFetches[0]?.url).toBe(NIM_URL);

    await expect(
      callModel({ messages: [{ role: "user", content: "prompt 41" }] }, env),
    ).rejects.toThrow(RateLimitedError);

    // The rejected call never reaches upstream (Review Focus 3: no retry storm).
    expect(upstreamFetches).toHaveLength(40);
  });

  it("serves an identical cacheKey from cache - upstream fetch count stays at 1", async () => {
    const request: ModelRequest = {
      messages: [{ role: "user", content: "summarize the attached document" }],
      cacheKey: "doc-42",
    };

    expect(await callModel(request, env)).toBe(OK_CONTENT);
    expect(await callModel(request, env)).toBe(OK_CONTENT);

    expect(upstreamFetches).toHaveLength(1);
  });

  it("maps an upstream 429 to RateLimitedError after exactly one attempt (no internal retry)", async () => {
    respondWith = () => new Response("upstream rate limited", { status: 429 });

    await expect(
      callModel({ messages: [{ role: "user", content: "hi" }] }, env),
    ).rejects.toThrow(RateLimitedError);

    expect(upstreamFetches).toHaveLength(1);
  });

  it("routes through AI_GATEWAY_URL with BYOK headers when configured", async () => {
    await callModel(
      { messages: [{ role: "user", content: "hi" }] },
      { ...env, AI_GATEWAY_URL: GATEWAY_URL },
    );

    expect(upstreamFetches).toHaveLength(1);
    const call = upstreamFetches[0];
    expect(call?.url).toBe(GATEWAY_URL);
    expect(call?.init?.method).toBe("POST");
    const headers = call?.init?.headers as Record<string, string>;
    expect(headers["Authorization"]).toBe("Bearer unit-test-nim-key");
    expect(headers["cf-aig-byok"]).toBe("unit-test-nim-key");
  });
});
