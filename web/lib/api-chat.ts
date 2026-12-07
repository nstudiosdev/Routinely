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

import { apiRequest } from "./api.ts";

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

export async function sendChat(input: SendChatInput): Promise<ChatResult> {
  const history = (input.history ?? []).slice(-MAX_CHAT_HISTORY);
  const body: SendChatInput = { message: input.message, history };
  if (input.model !== undefined) body.model = input.model;
  if (input.images !== undefined && input.images.length > 0) {
    body.images = input.images;
  }
  // Chat always answers JSON (`{ reply, changes }`), so the frozen
  // `apiRequest` empty-body rule for 204s (see `api-routine.ts`) never bites.
  return apiRequest<ChatResult>("POST", "/chat", body);
}

export async function listModels(): Promise<{
  models: ModelInfo[];
  default: string;
}> {
  return apiRequest<{ models: ModelInfo[]; default: string }>("GET", "/models");
}
