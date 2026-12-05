import type { Env } from "../env";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ModelRequest {
  messages: ChatMessage[];
  cacheKey?: string;
  model?: string;
  maxTokens?: number;
}

export class RateLimitedError extends Error {}

// THE chokepoint ------------------------------------------------------------
// Every NIM call in this codebase flows through callModel(); no other file may
// fetch the model URL (plan Global Constraint; spec consideration #3: one
// rate-limited path, no retry storms).

const NIM_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
// Default model for the chokepoint. User directive (2026-12-05): the NVIDIA
// nemotron model from the local .env file; overridable per-deploy via env.NIM_MODEL.
const DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";
const RATE_LIMIT_PER_MINUTE = 40;
const CACHE_TTL_SECONDS = 300;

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

export async function callModel(req: ModelRequest, env: Env): Promise<string> {
  const { cacheKey } = req;

  // 1. Response cache: an identical cacheKey is served with no bucket permit
  //    and no upstream call.
  if (cacheKey !== undefined) {
    const hit = await env.CACHE.get(cacheKey);
    if (hit !== null) return hit;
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

  const body = JSON.stringify({
    model: req.model ?? env.NIM_MODEL ?? DEFAULT_MODEL,
    messages: req.messages,
    ...(req.maxTokens !== undefined && { max_tokens: req.maxTokens }),
  });

  const response = await fetch(env.AI_GATEWAY_URL ?? NIM_URL, {
    method: "POST",
    headers,
    body,
  });

  // 4. Upstream 429 → RateLimitedError. Exactly one attempt, no retry.
  if (response.status === 429) {
    throw new RateLimitedError("Upstream NIM rate limit (429)");
  }
  if (!response.ok) {
    throw new Error(`NIM request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new Error("Malformed NIM response: missing choices[0].message.content");
  }

  // 5. Cache the success body under cacheKey (KV TTL 300s; in prod the gateway
  //    is asked for the same TTL via cf-aig-cache-ttl).
  if (cacheKey !== undefined) {
    await env.CACHE.put(cacheKey, content, { expirationTtl: CACHE_TTL_SECONDS });
  }

  return content;
}
