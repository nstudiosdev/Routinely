import type { Env } from "./env";
import { HttpError } from "./middleware/auth";
import { handleAuthSession, handleDevSession } from "./routes/auth";
import { handleChat } from "./routes/chat";
import { handleDocuments, DOCUMENTS_PATH } from "./routes/documents";
import { handleMilestones } from "./routes/milestones";
import { handleModels } from "./routes/models";
import { handleOfftimes } from "./routes/offtimes";
import { handleRoutines, ROUTINES_PATH } from "./routes/routines";
import { handleSettings } from "./routes/settings";
import { handleTasks } from "./routes/tasks";
import { handleSummarizeBatch } from "./queue/summarize";

// CORS ------------------------------------------------------------------------
// Allowed origins: any localhost port (Flutter dev server) plus the configured
// production origin. Other origins get no Access-Control-Allow-Origin header,
// so the browser blocks them.
const LOCAL_ORIGIN_PATTERN = /^https?:\/\/localhost(?::\d+)?$/;
// Set to the deployed origin before enabling production traffic ("" = unset).
const PROD_ORIGIN = "";

function isAllowedOrigin(origin: string): boolean {
  return LOCAL_ORIGIN_PATTERN.test(origin) || (PROD_ORIGIN !== "" && origin === PROD_ORIGIN);
}

function corsHeaders(request: Request): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  });
  const origin = request.headers.get("Origin");
  if (origin !== null && isAllowedOrigin(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  return headers;
}

function withCors(request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  corsHeaders(request).forEach((value, key) => headers.set(key, value));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Router ----------------------------------------------------------------------

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    // CORS preflight never reaches a route.
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    let response: Response;
    try {
      if (request.method === "GET" && url.pathname === "/api/health") {
        response = Response.json({ ok: true });
      } else if (request.method === "POST" && url.pathname === "/api/auth/session") {
        response = await handleAuthSession(request, env);
      } else if (request.method === "POST" && url.pathname === "/api/dev/session") {
        // Dev-only bypass (Task 21): 404s unless DEV_AUTH === "1".
        response = await handleDevSession(request, env);
      } else if (DOCUMENTS_PATH.test(url.pathname)) {
        // More specific than the tasks catch-all below (…/:id/documents).
        response = await handleDocuments(request, env);
      } else if (ROUTINES_PATH.test(url.pathname)) {
        // Generation / regenerate / accept / unrealistic feedback.
        response = await handleRoutines(request, env);
      } else if (url.pathname === "/api/settings") {
        // Available-hours window (GET / PUT) — Task 11.
        response = await handleSettings(request, env);
      } else if (
        url.pathname === "/api/offtimes" ||
        url.pathname.startsWith("/api/offtimes/")
      ) {
        // Off-timings CRUD (fixed events) — plan Task 2, before the tasks
        // catch-all below.
        response = await handleOfftimes(request, env);
      } else if (
        url.pathname === "/api/milestones" ||
        url.pathname.startsWith("/api/milestones/")
      ) {
        // Daily milestones (list / tick / proof documents) — plan Task 3,
        // before the tasks catch-all below.
        response = await handleMilestones(request, env);
      } else if (request.method === "POST" && url.pathname === "/api/chat") {
        // AI chat with the bounded tool loop (plan Task 8) — before the tasks
        // catch-all below.
        response = await handleChat(request, env);
      } else if (request.method === "GET" && url.pathname === "/api/models") {
        // Registry read for the chat model selector (Task 6) — before the
        // tasks catch-all below.
        response = await handleModels(request, env);
      } else if (
        url.pathname === "/api/tasks" ||
        url.pathname.startsWith("/api/tasks/")
      ) {
        response = await handleTasks(request, env);
      } else {
        response = new Response("Not Found", { status: 404 });
      }
    } catch (error) {
      // Central error shaping: every route throws HttpError for expected
      // failures; this is the single place they become JSON `{ error }`.
      // Anything else propagates as a genuine 500.
      if (error instanceof HttpError) {
        response = Response.json({ error: error.message }, { status: error.status });
      } else {
        throw error;
      }
    }
    return withCors(request, response);
  },

  // summarize queue consumer (Task 7): one batch → per-message ack/retry.
  async queue(batch: MessageBatch<unknown>, env: Env): Promise<void> {
    await handleSummarizeBatch(batch, env);
  },
} satisfies ExportedHandler<Env>;
