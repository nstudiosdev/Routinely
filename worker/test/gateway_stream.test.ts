import { env as cloudflareEnv } from "cloudflare:test";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "../src/middleware/auth";
import type { Env } from "../src/env";
import { callModel } from "../src/ai/gateway";

// Task 13-A: the streaming sibling of the one chokepoint. `callModel` gains an
// optional `onDelta` callback; with it the NIM request carries `stream: true`
// and the upstream SSE body is assembled into the same full-string return the
// non-streaming path produces. Same harness pattern as gateway.test.ts.
const env = {
  CACHE: cloudflareEnv.CACHE,
  NIM_API_KEY: "unit-test-nim-key",
} as unknown as Env;

const NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

// Fresh 40-permit window per test (module-level bucket state).
const BASE_TIME = Date.now();
let minuteOffset = 5000;

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    }),
    { status: 200, headers: { "content-type": "text/event-stream" } },
  );
}

function deltaLine(content: string): string {
  return `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
}

interface SeenRequest {
  url: string;
  body: Record<string, unknown>;
}

let seen: SeenRequest | null;

beforeEach(() => {
  minuteOffset += 1;
  vi.spyOn(Date, "now").mockReturnValue(BASE_TIME + minuteOffset * 60_000);
  seen = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("callModel streaming (onDelta)", () => {
  it("sends stream:true, forwards every delta in order, returns the assembled content", async () => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = { url: String(input), body: JSON.parse(String(init?.body)) };
      // The JSON line is split mid-token across chunks on purpose: the parser
      // must buffer partial lines, not assume one chunk = one event.
      return sseResponse([
        `data: {"choices":[{"delta":{"con`,
        `tent":"{\\"final\\":"}}]}\n\n`,
        deltaLine('"Hel'),
        deltaLine('lo"}'),
        "data: [DONE]\n\n",
      ]);
    });

    const deltas: string[] = [];
    const content = await callModel(
      { messages: [{ role: "user", content: "hi" }] },
      env,
      (text) => deltas.push(text),
    );

    expect(seen!.url).toBe(NIM_URL);
    expect(seen!.body.stream).toBe(true);
    expect(deltas.join("")).toBe('{"final":"Hello"}');
    expect(content).toBe('{"final":"Hello"}');
  });

  it("keeps the non-streaming request unchanged when no onDelta is passed", async () => {
    vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
      seen = { url: String(input), body: JSON.parse(String(init?.body)) };
      return new Response(
        JSON.stringify({ choices: [{ message: { content: "plain" } }] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    expect(
      await callModel({ messages: [{ role: "user", content: "hi" }] }, env),
    ).toBe("plain");
    expect(seen!.body.stream).toBeUndefined();
  });

  it("maps an abort while reading the stream to HttpError 502 model gateway timeout", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            pull(controller) {
              controller.error(new DOMException("The operation was aborted.", "AbortError"));
            },
          }),
          { status: 200, headers: { "content-type": "text/event-stream" } },
        ),
    );

    let caught: unknown;
    try {
      await callModel({ messages: [{ role: "user", content: "hi" }] }, env, () => {});
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(HttpError);
    expect((caught as HttpError).status).toBe(502);
    expect((caught as HttpError).message).toBe("model gateway timeout");
  });
});
