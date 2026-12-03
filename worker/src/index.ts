import type { Env } from "./env";
import { handleAuthSession } from "./routes/auth";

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
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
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
    if (request.method === "GET" && url.pathname === "/api/health") {
      response = Response.json({ ok: true });
    } else if (request.method === "POST" && url.pathname === "/api/auth/session") {
      response = await handleAuthSession(request, env);
    } else {
      response = new Response("Not Found", { status: 404 });
    }
    return withCors(request, response);
  },
} satisfies ExportedHandler<Env>;
