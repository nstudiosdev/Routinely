import { z } from "zod";
import type { Env } from "../env";
import { callModel } from "../ai/gateway";
import {
  getDocument,
  insertDocumentFact,
  markDocumentFailed,
  recordDocumentAttempt,
} from "../db/queries";

// Constants -------------------------------------------------------------------

/**
 * Delivery attempts allowed before the row is marked `failed`. The wrangler
 * consumer sets `max_retries = 2` (initial dispatch + 2 retries = 3 attempts),
 * so the queue and this counter stop on the same attempt.
 */
const MAX_ATTEMPTS = 3;

/** Cap on extracted text sent to the model (NIM context guard). */
const MAX_TEXT_CHARS = 20_000;

// Schemas ---------------------------------------------------------------------

/** Message enqueued by `POST /api/tasks/:id/documents`. */
const queueMessageSchema = z.object({
  documentId: z.string().min(1),
  taskId: z.string().min(1),
  filename: z.string(),
  text: z.string(),
});

/** `{ summary, facts: { weight?, hours?, deadlines?: string[], topics: string[] } }` — the brief's shape, zod-validated. */
const factsSchema = z.object({
  weight: z.number().int().min(1).max(5).optional(),
  hours: z.number().min(0).optional(),
  deadlines: z.array(z.string()).optional(),
  topics: z.array(z.string()),
});
const modelOutputSchema = z.object({
  summary: z.string().min(1),
  facts: factsSchema,
});

const SYSTEM_PROMPT = `Extract the study or work facts from the document below.
Reply with ONLY JSON — no prose, no markdown fences — of exactly this shape:
{"summary": string, "facts": {"weight"?: 1-5, "hours"?: number, "deadlines"?: string[], "topics": string[]}}
"summary" is 1-3 sentences describing the document; "weight" is how critical it is (1-5); "hours" is hours per week it demands; "deadlines" are ISO dates; "topics" are short labels.`;

// Model output ----------------------------------------------------------------

/**
 * Pulls the JSON object out of the model's reply (tolerating ```json fences
 * and stray prose around the object). Throws when nothing parseable is there.
 */
function extractJson(raw: string): unknown {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(raw);
  const candidate = fenced?.[1] ?? raw;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error(`model output is not JSON: ${raw.slice(0, 200)}`);
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new Error(`model output is not JSON: ${raw.slice(0, 200)}`);
  }
}

// Consumer --------------------------------------------------------------------

type Outcome = "done" | "skipped" | "retry" | "failed";

/**
 * Processes one message with exactly ONE `callModel` call.
 *
 * - row not pending (already terminal, or deleted) → skip, ack, no model call
 * - success → zod-validated, row upserted to `cached`
 * - failure → attempt recorded; after the 3rd attempt the row becomes
 *   `failed` with the error TEXT, otherwise the message is re-queued
 */
async function summarizeOne(
  body: z.infer<typeof queueMessageSchema>,
  env: Env,
): Promise<Outcome> {
  const doc = await getDocument(env, body.documentId);
  if (doc === null || doc.status !== "pending") return "skipped";

  try {
    const raw = await callModel(
      {
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `Filename: ${body.filename}\n\n<document>\n${body.text.slice(0, MAX_TEXT_CHARS)}\n</document>`,
          },
        ],
      },
      env,
    );
    const parsed = modelOutputSchema.safeParse(extractJson(raw));
    if (!parsed.success) {
      const detail = parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      throw new Error(`invalid model output: ${detail}`);
    }
    await insertDocumentFact(env, {
      id: doc.id,
      taskId: doc.taskId,
      r2Key: doc.r2Key,
      filename: doc.filename,
      summary: parsed.data.summary,
      facts: parsed.data.facts,
    });
    return "done";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const attempt = await recordDocumentAttempt(env, doc.id, message);
    // 0 → the row left `pending` while we were working (e.g. the user
    // re-POSTed the file): the fresh enqueue owns it now — ack, don't fight.
    if (attempt === 0) return "skipped";
    if (attempt >= MAX_ATTEMPTS) {
      await markDocumentFailed(env, doc.id);
      return "failed";
    }
    return "retry";
  }
}

/**
 * `summarize` queue consumer (Task 7). Per message: validate the payload,
 * summarize or advance the failure lifecycle, then ack (done/skipped/failed)
 * or explicitly retry (attempt < 3).
 */
export async function handleSummarizeBatch(
  batch: MessageBatch<unknown>,
  env: Env,
): Promise<void> {
  for (const message of batch.messages) {
    const parsed = queueMessageSchema.safeParse(message.body);
    if (!parsed.success) {
      // Poison message: there is no row to update — drop it instead of looping.
      console.error(`summarize: dropping malformed message ${message.id}`);
      message.ack();
      continue;
    }
    const outcome = await summarizeOne(parsed.data, env);
    if (outcome === "retry") {
      message.retry();
    } else {
      message.ack();
    }
  }
}
