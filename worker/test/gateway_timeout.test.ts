import { env as cloudflareEnv } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/middleware/auth";
import type { Env } from "../src/env";
import { GENERATION_TIMEOUT_MS, callModel } from "../src/ai/gateway";

// Gateway timeout (Task 12-A): a hung NIM call must reject with
// HttpError(502, "model gateway timeout") instead of hanging the worker.
// The timeout is injected per-request (`timeoutMs`) so these tests run in
// milliseconds, never minutes. Same harness pattern as gateway.test.ts.
const env = {
  CACHE: cloudflareEnv.CACHE,
  NIM_API_KEY: "unit-test-nim-key",
} as unknown as Env;

const BASE_TIME = Date.now();
let minuteOffset = 1000;

beforeEach(() => {
  minuteOffset += 1;
  vi.spyOn(Date, "now").mockReturnValue(BASE_TIME + minuteOffset * 60_000);
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("callModel upstream timeout", () => {
  it("maps an aborted upstream fetch to HttpError 502 model gateway timeout", async () => {
    // What a timed-out fetch looks like: the runtime rejects with AbortError.
    vi.stubGlobal("fetch", () =>
      Promise.reject(new DOMException("The operation was aborted.", "AbortError")),
    );

    let caught: unknown;
    try {
      await callModel(
        { messages: [{ role: "user", content: "hi" }], timeoutMs: 50 },
        env,
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpError);
    expect((caught as HttpError).status).toBe(502);
    expect((caught as HttpError).message).toBe("model gateway timeout");
  });

  it("a hung upstream fetch rejects inside the injected timeout window", async () => {
    // A hung upstream: never resolves on its own, but honors abort like a
    // real fetch (rejects with AbortError when the signal fires).
    vi.stubGlobal(
      "fetch",
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
    );

    const started = Date.now();
    await expect(
      callModel({ messages: [{ role: "user", content: "hi" }], timeoutMs: 50 }, env),
    ).rejects.toMatchObject({ status: 502 });
    // Milliseconds, not minutes: the injected 50 ms timeout must be what ends
    // the call (generous ceiling so CI jitter cannot flake this).
    expect(Date.now() - started).toBeLessThan(5_000);
  });
});

// Task 19: the timeout is per-call-site. Chat stays chat-sized (120 s default,
// no override) while generation/repair/fixer/milestone calls pass the
// generation-grade bound. `timeoutMs` must actually reach the abort signal.
describe("callModel per-request timeout wiring", () => {
  function jsonResponse(): Response {
    return new Response(
      JSON.stringify({ choices: [{ message: { content: "ok" } }] }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }

  it("passes the override (and the default) to AbortSignal.timeout", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    vi.stubGlobal("fetch", (_input: RequestInfo | URL, init?: RequestInit) => {
      // Every attempt carries a live abort signal — that is the timeout.
      expect(init?.signal).toBeDefined();
      return Promise.resolve(jsonResponse());
    });

    // An injected short override (test path).
    await callModel({ messages: [{ role: "user", content: "hi" }], timeoutMs: 50 }, env);
    expect(timeoutSpy).toHaveBeenLastCalledWith(50);

    // Generation-grade calls carry the 300 s bound.
    await callModel(
      { messages: [{ role: "user", content: "hi" }], timeoutMs: GENERATION_TIMEOUT_MS },
      env,
    );
    expect(GENERATION_TIMEOUT_MS).toBe(300_000);
    expect(timeoutSpy).toHaveBeenLastCalledWith(300_000);

    // No override (chat) → the chat-sized default stays 120 s.
    await callModel({ messages: [{ role: "user", content: "hi" }] }, env);
    expect(timeoutSpy).toHaveBeenLastCalledWith(120_000);
  });
});
