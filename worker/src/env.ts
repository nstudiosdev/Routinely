import type { D1Database, Queue } from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  SUMMARIZE_QUEUE: Queue;
  SESSION_SECRET: string;
  GOOGLE_CLIENT_ID: string;
  NIM_API_KEY: string;
  AI_GATEWAY_URL?: string;
}
