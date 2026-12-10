import type { NextRequest } from "next/server";

// Catch-all proxy to the Cloudflare Worker (Task 18) -------------------------
//
// Replaces the `rewrites()` entry that used to forward `/api/:path*` to
// :8787.  The rewrite proxied the worker response through Next's dev
// compression middleware, which buffered every SSE frame until the stream
// closed (the chat UI stayed blank for the whole run, and long runs died with
// ERR_INCOMPLETE_CHUNKED_ENCODING).  This handler hands the upstream
// `ReadableStream` straight back to Next — no `await upstream.text()` — and
// marks the response `no-transform` so the compression layer does not buffer
// it either.
//
// Target base: `WORKER_ORIGIN` if set, else the local `wrangler dev` default.
// No secrets live here — the client's bearer token is forwarded verbatim.

const DEFAULT_WORKER_ORIGIN = "http://localhost:8787";

/** Methods whose request body is forwarded; GET/HEAD never carry one. */
const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type ProxyContext = { params: Promise<{ path: string[] }> };

function workerOrigin(): string {
  return process.env.WORKER_ORIGIN ?? DEFAULT_WORKER_ORIGIN;
}

async function proxy(request: NextRequest, context: ProxyContext): Promise<Response> {
  const { path } = await context.params;

  // Re-encode each decoded segment so ids with reserved characters survive,
  // and keep the query string (e.g. `/api/milestones?day=…`).
  const target =
    `${workerOrigin()}/api/${path.map(encodeURIComponent).join("/")}` + request.nextUrl.search;

  const upstreamHeaders = new Headers();
  const authorization = request.headers.get("authorization");
  if (authorization !== null) upstreamHeaders.set("authorization", authorization);
  const contentType = request.headers.get("content-type");
  if (contentType !== null) upstreamHeaders.set("content-type", contentType);

  const hasBody = BODY_METHODS.has(request.method);
  const init: RequestInit & { duplex?: "half" } = {
    method: request.method,
    headers: upstreamHeaders,
    body: hasBody ? request.body : undefined,
    // Keep the upstream request tied to the client connection so a dropped
    // browser cancels the worker's stream instead of leaving it running.
    signal: request.signal,
    // Never follow redirects: the worker's status/body are the contract.
    redirect: "manual",
    cache: "no-store",
  };
  // Node's fetch requires this whenever the body is a stream.
  if (hasBody) init.duplex = "half";

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch (error) {
    if (request.signal.aborted) throw error;
    return Response.json({ error: "worker unavailable" }, { status: 502 });
  }

  const responseHeaders = new Headers();
  const upstreamContentType = upstream.headers.get("content-type");
  if (upstreamContentType !== null) {
    responseHeaders.set("content-type", upstreamContentType);
  }
  // `no-store`: never cache an API answer.  `no-transform`: opts out of
  // Next's compression layer, which otherwise buffers a text/event-stream
  // body until the upstream stream closes (see the header note above).
  responseHeaders.set("cache-control", "no-store, no-transform");

  // 204/205/304 and bodyless replies must not carry a body.
  if (upstream.body === null || upstream.status === 204 || upstream.status === 205 || upstream.status === 304) {
    return new Response(null, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  }

  // The critical line: the body is the upstream ReadableStream itself.
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export function GET(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}

export function POST(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}

export function PUT(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}

export function PATCH(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}

export function DELETE(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}

export function HEAD(request: NextRequest, context: ProxyContext) {
  return proxy(request, context);
}
