// Chat API client — mirrors `worker/src/routes/chat.ts` (`POST /api/chat`)
// and `worker/src/routes/models.ts` (`GET /api/models`) exactly.
//
// - `POST /api/chat` `{ message, history? (≤ 10), model?, images? (≤ 3, each
//   ≤ 1 000 000 base64 chars) }` → `200 { reply, changes: [{ tool, summary }] }`
//   (422 on an invalid body or unknown `model`; 401 unauthenticated;
//   429 `rate_limited`; 502 `chat_failed`).
// - `GET  /api/models` → `200 { models: [{ id, label, kind }], default }`.
//
// Client-side caps mirror the worker (Global Constraints): history is sliced
// to the last 10 turns here so the wire body can never exceed the limit;
// images are validated by `validateChatImages` BEFORE any network call — the
// chat controller surfaces its message inline and never calls `sendChat`.
//
// Task 14 adds the opt-in streaming sibling `streamChat` (`stream: true`):
// the SAME `POST /api/chat` route answers `text/event-stream` with `delta` /
// `tool` / `done` / `error` events (worker Task 13). Pre-stream failures keep
// their HTTP status and the `api.ts` 401 contract; only `done.reply` is
// authoritative, every `delta` is transient display data.
//
// Task 17 surfaces the worker's Task 16 activity frames (`progress` /
// `tool_start`) through the additive `onEvent` handler. `:` keep-alive
// comments and unknown event types are dropped by the parser, so adding a new
// worker event can never break an older client.

import { apiRequest, ApiError } from "./api.ts";
import { clearToken, getToken } from "./token-store.ts";

/** One conversation turn as the worker's `historyTurnSchema` reads it. */
export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/** One attached image: base64 payload (no `data:` prefix) + MIME type. */
export interface ChatImage {
  mimeType: string;
  data: string;
}

export interface SendChatInput {
  message: string;
  history?: ChatTurn[];
  model?: string;
  images?: ChatImage[];
}

export interface ChatChange {
  tool: string;
  summary: string;
}

export interface ChatResult {
  reply: string;
  changes: ChatChange[];
}

export interface ModelInfo {
  id: string;
  label: string;
  kind: "text" | "vision";
}

/** Mirrors the worker's `history` (`.max(10)`) and `images` caps. */
export const MAX_CHAT_HISTORY = 10;
export const MAX_CHAT_IMAGES = 3;
export const MAX_IMAGE_BASE64_CHARS = 1_000_000;

/**
 * Client-side image gate (Review Focus #6): more than 3 files, or any file
 * over 1 000 000 base64 chars post-encode, is rejected with a message the
 * pane renders inline. Returns `null` when the batch may be sent.
 */
export function validateChatImages(images: ChatImage[]): string | null {
  if (images.length > MAX_CHAT_IMAGES) {
    return `Attach at most ${MAX_CHAT_IMAGES} images.`;
  }
  for (const image of images) {
    if (image.data.length > MAX_IMAGE_BASE64_CHARS) {
      return "That image is too large — keep each file under ~750 KB.";
    }
  }
  return null;
}

/** One SSE event from `POST /api/chat` with `stream: true` (worker Task 13). */
export type ChatStreamEvent =
  | { type: "delta"; text: string }
  /** Task 16: emitted BEFORE each model call so a long wait is never silent. */
  | { type: "progress"; phase: string; round: number }
  /** Task 16: emitted BEFORE a tool executes (the summary arrives later). */
  | { type: "tool_start"; tool: string }
  | { type: "tool"; tool: string; summary: string }
  | { type: "done"; reply: string; changes: ChatChange[]; stopped: boolean }
  | { type: "error"; message: string };

/**
 * Event sink for `streamChat`. Every callback carries TRANSIENT UI data only —
 * `delta` is the model's raw output for the round (tool-protocol JSON on tool
 * rounds), so the resolved `done.reply` is the one authoritative text.
 *
 * `onEvent` observes every parsed event (Task 17). It never replaces the
 * typed callbacks: `delta` / `tool` / `done` / `error` keep their exact
 * semantics, so an observer that only understands `progress` / `tool_start`
 * can ignore the rest. `:` keep-alive comments and unknown event types never
 * reach it (forward-compatible).
 */
export interface ChatStreamHandlers {
  onDelta?: (text: string) => void;
  onTool?: (change: ChatChange) => void;
  onEvent?: (event: ChatStreamEvent) => void;
}

/**
 * Raised when the SSE body ends (or the connection breaks) before a terminal
 * `done` event: the caller keeps whatever partial text it already showed.
 */
export class StreamInterruptedError extends Error {
  constructor(message = "Connection interrupted — the reply may be incomplete.") {
    super(message);
    this.name = "StreamInterruptedError";
  }
}

/** The request body both chat paths share (history capped, stream opt-in). */
function chatBody(input: SendChatInput, stream: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    message: input.message,
    history: (input.history ?? []).slice(-MAX_CHAT_HISTORY),
  };
  if (stream) body.stream = true;
  if (input.model !== undefined) body.model = input.model;
  if (input.images !== undefined && input.images.length > 0) {
    body.images = input.images;
  }
  return body;
}

export async function sendChat(input: SendChatInput): Promise<ChatResult> {
  // Chat always answers JSON (`{ reply, changes }`), so the frozen
  // `apiRequest` empty-body rule for 204s (see `api-routine.ts`) never bites.
  return apiRequest<ChatResult>("POST", "/chat", chatBody(input, false));
}

/** Narrows one parsed `data:` JSON value into a known SSE event, or `null`. */
function toStreamEvent(value: unknown): ChatStreamEvent | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  switch (record.type) {
    case "delta":
      return typeof record.text === "string"
        ? { type: "delta", text: record.text }
        : null;
    case "progress":
      // `phase` is kept as an open string: the worker only sends
      // `calling_model` today, and a future phase must not break the parser.
      return typeof record.phase === "string" &&
        typeof record.round === "number" &&
        Number.isFinite(record.round)
        ? { type: "progress", phase: record.phase, round: record.round }
        : null;
    case "tool_start":
      return typeof record.tool === "string"
        ? { type: "tool_start", tool: record.tool }
        : null;
    case "tool":
      return typeof record.tool === "string" && typeof record.summary === "string"
        ? { type: "tool", tool: record.tool, summary: record.summary }
        : null;
    case "done": {
      if (typeof record.reply !== "string") return null;
      const changes: ChatChange[] = Array.isArray(record.changes)
        ? record.changes.flatMap((entry: unknown): ChatChange[] => {
            if (typeof entry !== "object" || entry === null) return [];
            const change = entry as Record<string, unknown>;
            return typeof change.tool === "string" && typeof change.summary === "string"
              ? [{ tool: change.tool, summary: change.summary }]
              : [];
          })
        : [];
      return {
        type: "done",
        reply: record.reply,
        changes,
        stopped: record.stopped === true,
      };
    }
    case "error":
      return typeof record.message === "string"
        ? { type: "error", message: record.message }
        : null;
    default:
      return null;
  }
}

/**
 * Incremental SSE parser. Chunks arrive at arbitrary boundaries (a frame can
 * be split mid-line or mid-JSON), so unfinished bytes stay buffered until the
 * blank-line frame delimiter; malformed frames are skipped, never thrown.
 */
export function createSseParser(): { push: (chunk: string) => ChatStreamEvent[] } {
  let buffer = "";
  return {
    push(chunk: string): ChatStreamEvent[] {
      buffer += chunk;
      const events: ChatStreamEvent[] = [];
      for (;;) {
        const boundary = /\r?\n\r?\n/.exec(buffer);
        if (boundary === null) break;
        const frame = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = frame
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).replace(/^ /, ""))
          .join("\n");
        if (data === "") continue;
        let parsed: unknown;
        try {
          parsed = JSON.parse(data);
        } catch {
          continue;
        }
        const event = toStreamEvent(parsed);
        if (event !== null) events.push(event);
      }
      return events;
    },
  };
}

/** Applies one event to the caller's handlers; a `done` finalizes the result. */
function applyStreamEvent(
  event: ChatStreamEvent,
  handlers: ChatStreamHandlers,
): ChatResult | null {
  // Observation hook first: `onEvent` is additive and must never change the
  // authoritative semantics below (deltas stay transient, `done.reply` wins).
  handlers.onEvent?.(event);
  switch (event.type) {
    case "delta":
      handlers.onDelta?.(event.text);
      return null;
    case "progress":
    case "tool_start":
      // Activity-only frames (Task 17): the `onEvent` observation above is
      // their only consumer; they never contribute reply content.
      return null;
    case "tool":
      handlers.onTool?.({ tool: event.tool, summary: event.summary });
      return null;
    case "done":
      return { reply: event.reply, changes: event.changes };
    case "error":
      // A terminal in-stream failure: the message is the worker's error text.
      throw new ApiError(
        event.message,
        event.message === "rate_limited" ? 429 : 502,
      );
  }
}

/**
 * Streaming sibling of `sendChat`: `POST /api/chat` with `stream: true`, then
 * consumes the SSE body and resolves with the terminal `done` payload.
 *
 * Mirrors `api.ts`'s security contract EXACTLY for pre-stream failures (the
 * only place a status code still exists): bearer header from `token-store`,
 * and on 401 the token is cleared plus `auth:unauthorized` is dispatched on
 * `window` — the SSE transport is separate, the auth behavior is not forked.
 *
 * Failures once headers are committed can only arrive as an SSE `error`
 * event (thrown as `ApiError`) or as a cut body (`StreamInterruptedError`).
 */
export async function streamChat(
  input: SendChatInput,
  handlers: ChatStreamHandlers = {},
): Promise<ChatResult> {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch("/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify(chatBody(input, true)),
  });

  if (!response.ok) {
    // Same 401 behavior as `apiRequest` in `api.ts` (Task 3 listens for it).
    if (response.status === 401) {
      clearToken();
      if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
    }
    let message = `Request failed with status ${response.status}`;
    try {
      const data: unknown = await response.json();
      if (typeof data === "object" && data !== null && "error" in data) {
        const detail = (data as { error: unknown }).error;
        if (typeof detail === "string" && detail.length > 0) message = detail;
      }
    } catch {
      // Non-JSON error body: keep the status-derived message.
    }
    throw new ApiError(message, response.status);
  }

  if (response.body === null) throw new StreamInterruptedError();

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createSseParser();
  let result: ChatResult | null = null;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      for (const event of parser.push(decoder.decode(value, { stream: true }))) {
        const terminal = applyStreamEvent(event, handlers);
        if (terminal !== null) result = terminal;
      }
    }
  } catch (error) {
    // An in-stream `error` event is already a typed ApiError; anything else
    // means the transport broke before `done` (network cut, aborted tab).
    if (error instanceof ApiError) throw error;
    throw new StreamInterruptedError();
  } finally {
    reader.releaseLock();
  }

  if (result === null) throw new StreamInterruptedError();
  return result;
}

export async function listModels(): Promise<{
  models: ModelInfo[];
  default: string;
}> {
  return apiRequest<{ models: ModelInfo[]; default: string }>("GET", "/models");
}
