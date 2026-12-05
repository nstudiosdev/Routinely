import type { D1Database, KVNamespace, Queue } from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  SUMMARIZE_QUEUE: Queue;
  SESSION_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  NIM_API_KEY: string;
  // Optional override for the chokepoint's default model (user directive
  // 2026-12-05: nemotron from the local .env; falls back to DEFAULT_MODEL).
  NIM_MODEL?: string;
  AI_GATEWAY_URL?: string;
  // Response cache for the AI chokepoint (src/ai/gateway.ts) — sanctioned
  // addition per Task 6 brief; bound in wrangler.toml.
  CACHE: KVNamespace;
}
