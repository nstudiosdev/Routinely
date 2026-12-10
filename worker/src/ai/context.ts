import type { Env } from "../env";
import {
  getDocsForTasks,
  getProfileSettings,
  listFixedEvents,
  listReplanFeedback,
  listTasks,
  type DocFact,
  type FixedEventRecord,
} from "../db/queries";
import type { Session } from "../middleware/auth";
import { daysOfRecurRule } from "../validate/rules";
import type {
  GenerationContext as PromptGenerationContext,
  PromptFixedEvent,
} from "./prompts";
import type { FixedEvent, UserSettings } from "../validate/rules";

// Generation context (plan Task 8, extracted from `performGeneration`) --------
//
// The context-assembly half of the generation flow, moved VERBATIM out of
// `routes/routines.ts` so the chat route (and Task 9's milestone generation)
// can inject the same fenced snapshot without duplicating the queries. The
// day-encoding helpers come from `validate/rules.ts` (the 0 = Sunday … 6 =
// Saturday convention lives only there), reached through `daysOfRecurRule`.

/** How many `replan_feedback` reasons are embedded in the prompt (last N). */
export const REPLAN_FEEDBACK_LIMIT = 10;

/**
 * Settings → the validator's window shape: a non-string edge reads as unset
 * (""), so a user who stored nothing gets the same "no window" answer as a
 * user who cleared it.
 */
export function toUserSettings(settings: Record<string, unknown>): UserSettings {
  const read = (key: string): string =>
    typeof settings[key] === "string" ? (settings[key] as string) : "";
  return {
    availableHoursStart: read("availableHoursStart"),
    availableHoursEnd: read("availableHoursEnd"),
  };
}

/** available-hours window from settings, or null when the user set none. */
function availableHoursOf(
  settings: Record<string, unknown>,
): { start: string; end: string } | null {
  const window = toUserSettings(settings);
  return window.availableHoursStart !== "" && window.availableHoursEnd !== ""
    ? { start: window.availableHoursStart, end: window.availableHoursEnd }
    : null;
}

/**
 * Everything one prompt is built from: `prompts.ts`'s prompt-ready
 * `GenerationContext` (tasks, document facts, fixed events, settings,
 * available-hours window, replan feedback, clarifying answers) plus the two
 * extra views of the fixed-event rows the generation flow still needs AFTER
 * the prompt is built — the raw rows (counts/traceability for
 * `generatedFrom`) and the weekday-numbered rows (`validateRoutine`'s input).
 *
 * `answers` starts empty: it is user-supplied per request, so the caller
 * overrides it (`{ ...built, answers: options.answers }`).
 */
export interface GenerationContext
  extends Omit<PromptGenerationContext, "fixedEvents"> {
  /**
   * The prompt-bound snapshot of `fixed_events` — the prompt shape PLUS the
   * row id (Task 20). The chat model can only change an existing off-time via
   * `update_offtime`/`delete_offtime`, both of which need its id; without one
   * in the fenced context every "change my classes" became a duplicate create.
   * Ids inside the `<context>` fence are data like every other field.
   */
  fixedEvents: (PromptFixedEvent & { id: string })[];
  /** Raw `fixed_events` rows as loaded. */
  fixedEventRows: FixedEventRecord[];
  /** The same rows with weekday numbers (0 = Sunday … 6 = Saturday). */
  weekdayFixedEvents: FixedEvent[];
}

/**
 * Loads everything a generation (or chat) prompt embeds — the five reads and
 * the mappings below moved unchanged from `performGeneration`. Behavior is
 * identical: same queries, same order, same shapes.
 */
export async function buildGenerationContext(
  env: Env,
  session: Session,
): Promise<GenerationContext> {
  const tasks = await listTasks(env);
  const documents: DocFact[] = await getDocsForTasks(env, tasks.map((task) => task.id));
  const fixedRows = await listFixedEvents(env);
  const settings = await getProfileSettings(env, session.sub);
  const feedback = await listReplanFeedback(env, REPLAN_FEEDBACK_LIMIT);

  const weekdayFixedEvents: FixedEvent[] = fixedRows.map((row) => ({
    id: row.id,
    title: row.title,
    days: daysOfRecurRule(row.recurRule),
    start: row.startTime,
    durationMinutes: row.durationMinutes,
    bufferBeforeMinutes: row.bufferBeforeMinutes,
    bufferAfterMinutes: row.bufferAfterMinutes,
  }));

  return {
    tasks,
    documents,
    fixedEventRows: fixedRows,
    weekdayFixedEvents,
    fixedEvents: fixedRows.map((row) => ({
      id: row.id,
      title: row.title,
      recurRule: row.recurRule,
      start: row.startTime,
      durationMinutes: row.durationMinutes,
      bufferBeforeMinutes: row.bufferBeforeMinutes,
      bufferAfterMinutes: row.bufferAfterMinutes,
    })),
    settings,
    availableHours: availableHoursOf(settings),
    feedback,
    answers: [],
  };
}
