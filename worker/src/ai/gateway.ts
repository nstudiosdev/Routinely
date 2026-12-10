import type { Env } from "../env";
import { HttpError } from "../middleware/auth";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ModelRequest {
  messages: ChatMessage[];
  cacheKey?: string;
  model?: string;
  maxTokens?: number;
  /**
   * Upstream timeout override (ms). Production calls use GATEWAY_TIMEOUT_MS;
   * tests inject a millisecond-scale value so the timeout path runs in ms,
   * never minutes.
   */
  timeoutMs?: number;
}

export class RateLimitedError extends Error {}

// THE chokepoint ------------------------------------------------------------
// Every NIM call in this codebase flows through callModel(); no other file may
// fetch the model URL (plan Global Constraint; spec consideration #3: one
// rate-limited path, no retry storms).

const NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
// Default model for the chokepoint. User directive (2026-12-05): the NVIDIA
// nemotron model from the local .env file; overridable per-deploy via env.NIM_MODEL.
export const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";
const RATE_LIMIT_PER_MINUTE = 40;
const CACHE_TTL_SECONDS = 300;

// Upstream timeout (120 000 ms): a hung NIM call must never hang the worker
// (proven live: a 120 s+ hang with zero log). No spec caps this — 120 s is a
// generous upper bound above the slowest successful bake-off generation calls,
// so legitimate slow completions finish while a dead upstream always surfaces
// as a 502 instead of an unlogged hang. Per-request `ModelRequest.timeoutMs`
// overrides this (tests inject milliseconds).
const GATEWAY_TIMEOUT_MS = 120_000;

/**
 * Generation-grade upstream bound (300 000 ms), passed per call site by the
 * generation family: the generation prompt, its single repair re-call, the
 * bounded validation fixer's calls, and milestone generation. Each of those is
 * a large-output call that legitimately takes 40–90 s (live 2026-12-11), so the
 * chat-sized 120 s bound cut them off exactly at the limit (120 111 ms → 502
 * `generation_failed`). Chat keeps the 120 s default: a chat reply that takes
 * five minutes is a hang, not a slow answer.
 */
export const GENERATION_TIMEOUT_MS = 300_000;

// Local token bucket: epoch-minute -> call timestamps within that minute.
// In-isolate Map by design (dev path; prod additionally has the gateway limit).
const buckets = new Map<number, number[]>();

function takePermit(now: number): void {
  const minute = Math.floor(now / 60_000);
  // Drop expired windows so the map cannot grow without bound.
  for (const key of buckets.keys()) {
    if (key < minute) buckets.delete(key);
  }
  const window = buckets.get(minute) ?? [];
  if (window.length >= RATE_LIMIT_PER_MINUTE) {
    throw new RateLimitedError(`Rate limit of ${RATE_LIMIT_PER_MINUTE} requests/minute exceeded`);
  }
  window.push(now);
  buckets.set(minute, window);
}

/**
 * Single upstream attempt with a hard timeout. On expiry the runtime aborts
 * the fetch (AbortError) and this throws `HttpError(502, "model gateway
 * timeout")` — 502 = upstream failure, matching the routes' existing 502
 * `generation_failed` convention for upstream failures. Any other fetch
 * rejection (network error, mocked rejection) propagates unchanged.
 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    if (isAbortError(error)) {
      throw new HttpError(502, "model gateway timeout");
    }
    throw error;
  }
}

/**
 * Name check (not instanceof): the abort reason crosses runtime realms in
 * tests and mocks, where instanceof DOMException may not hold. A timeout that
 * fires while a streamed body is being read must map exactly like a fetch
 * timeout (Task 13-A: the 120 s bound still covers the whole stream).
 */
function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

/** Callback invoked with each assistant token as it arrives from NIM. */
export type DeltaCallback = (text: string) => void;

/**
 * Reads an SSE completion body (`stream: true`) to its end, forwarding every
 * `choices[0].delta.content` piece through `onDelta` and returning the full
 * assembled string — the same value the non-streaming path gets from
 * `choices[0].message.content`, so callers parse one shape only.
 */
async function readEventStream(
  response: Response,
  onDelta: DeltaCallback,
): Promise<string> {
  const body = response.body;
  if (body === null) throw new Error("Malformed NIM stream: empty body");

  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let messageContent: string | undefined;

  const consumeLine = (line: string): void => {
    if (!line.startsWith("data:")) return;
    const data = line.slice("data:".length).trim();
    if (data === "" || data === "[DONE]") return;
    let payload: {
      choices?: Array<{
        delta?: { content?: unknown };
        message?: { content?: unknown };
      }>;
    };
    try {
      payload = JSON.parse(data) as typeof payload;
    } catch {
      return; // A malformed event line is skipped, never fatal.
    }
    const choice = payload.choices?.[0];
    if (typeof choice?.message?.content === "string") {
      messageContent = choice.message.content;
    }
    const delta = choice?.delta?.content;
    if (typeof delta === "string" && delta !== "") {
      content += delta;
      onDelta(delta);
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        consumeLine(buffer.slice(0, newline).replace(/\r$/, ""));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    if (buffer !== "") consumeLine(buffer.replace(/\r$/, ""));
  } catch (error) {
    if (isAbortError(error)) throw new HttpError(502, "model gateway timeout");
    throw error;
  }

  // Some gateways emit the whole answer in a trailing `message` instead of
  // deltas; use it (and stream it as one delta) so no reply is ever lost.
  if (content === "" && typeof messageContent === "string" && messageContent !== "") {
    onDelta(messageContent);
    return messageContent;
  }
  if (content === "") throw new Error("Malformed NIM stream: no content deltas");
  return content;
}

export async function callModel(
  req: ModelRequest,
  env: Env,
  onDelta?: DeltaCallback,
): Promise<string> {
  const { cacheKey } = req;

  // 1. Response cache: an identical cacheKey is served with no bucket permit
  //    and no upstream call.
  if (cacheKey !== undefined) {
    const hit = await env.CACHE.get(cacheKey);
    if (hit !== null) {
      // A streaming caller still receives the cached text (one delta).
      onDelta?.(hit);
      return hit;
    }
  }

  // 2. Local token bucket — rejected calls never reach upstream and are never
  //    retried internally.
  takePermit(Date.now());

  // 3. Single upstream attempt (direct NIM, or through AI Gateway in prod).
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${env.NIM_API_KEY}`,
  };
  if (env.AI_GATEWAY_URL !== undefined) {
    // BYOK with the NIM key (spec): the gateway sees the provider key under
    // this header; direct-NIM calls only carry Authorization.
    headers["cf-aig-byok"] = env.NIM_API_KEY;
    if (cacheKey !== undefined) {
      headers["cf-aig-cache-ttl"] = String(CACHE_TTL_SECONDS);
    }
  }

  // `stream` is present ONLY for the opt-in streaming path (Task 13-A): the
  // non-streaming request body stays byte-identical.
  const body = JSON.stringify({
    model: req.model ?? env.NIM_MODEL ?? DEFAULT_MODEL,
    messages: req.messages,
    ...(req.maxTokens !== undefined && { max_tokens: req.maxTokens }),
    ...(onDelta !== undefined && { stream: true }),
  });

  const response = await fetchWithTimeout(
    env.AI_GATEWAY_URL ?? NIM_URL,
    {
      method: "POST",
      headers,
      body,
    },
    req.timeoutMs ?? GATEWAY_TIMEOUT_MS,
  );

  // 4. Upstream 429 → RateLimitedError. Exactly one attempt, no retry.
  if (response.status === 429) {
    throw new RateLimitedError("Upstream NIM rate limit (429)");
  }
  if (!response.ok) {
    throw new Error(`NIM request failed with status ${response.status}`);
  }

  // 5. Streaming: assemble the SSE deltas into the same full string. Any
  //    failure mid-stream surfaces as a thrown error, exactly like the
  //    non-streaming path.
  if (onDelta !== undefined) {
    const content = await readEventStream(response, onDelta);
    if (cacheKey !== undefined) {
      await env.CACHE.put(cacheKey, content, { expirationTtl: CACHE_TTL_SECONDS });
    }
    return content;
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Malformed NIM response: missing choices[0].message.content");
  }

  // 6. Cache the success body under cacheKey (KV TTL 300s; in prod the gateway
  //    is asked for the same TTL via cf-aig-cache-ttl).
  if (cacheKey !== undefined) {
    await env.CACHE.put(cacheKey, content, { expirationTtl: CACHE_TTL_SECONDS });
  }

  return content;
}
