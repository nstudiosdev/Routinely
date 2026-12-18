// Week grid: render, drag, resize, persistence.
//
// Data flows server-first: the framework-free controller below loads
// `GET /api/routines/latest` and persists human edits via
// `PATCH /api/routines/:id/blocks/:blockId`. Drag/resize previews use the
// `lib/slots.ts` mirrors of `worker/src/ai/ops.ts`; every edit is optimistic,
// then reconciled with the response `{ block }`, and rolled back to fetched
// server truth when the PATCH rejects (stale-version 404/422 — Review
// Focus #4). Generation arms never blank the page: `none` → GenerateCTA,
// `needs_questions` → QuestionsPanel, 429/5xx → inline banner (Review
// Focus #3). `refresh()` re-runs the load — Task 6 calls it after chat
// `changes`.
//
// Task 23: generation is never presented as clean when it is not. A
// generate/regenerate response carries `violations`/`residual` — what the
// bounded fixer could NOT repair (Task 22 clamps/drops out-of-bounds blocks
// server-side) — and the controller keeps them in a persistent amber warning
// above the grid until the next generation attempt or a manual `refresh()`.
// Residual entries may name a block that was DROPPED before persistence, so
// block ids in a residual are DISPLAY ONLY (never looked up), and a draft
// whose every block was dropped is reported as such instead of appearing as an
// empty-but-healthy week.

"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  getLatestRoutine as defaultGetLatest,
  listBlockSubmissions as defaultListSubmissions,
  patchBlock as defaultPatchBlock,
  seedWeek as defaultSeedWeek,
  setBlock as defaultSetBlock,
  setBlockSubmission as defaultSetSubmission,
  type GenerateRoutineResult,
  type LatestRoutine,
  type PatchBlockBody,
  type WeekSeedSource,
} from "../../lib/api-routine.ts";
import { updateTask as defaultUpdateTask } from "../../lib/api-tasks.ts";
import { ApiError } from "../../lib/api.ts";
import {
  GRID_MINUTES,
  DAY_START,
  DAY_END,
  applyDrag,
  clampResize,
  clampToDay,
  formatDuration,
  snap15,
  type ResizeEdge,
  type Span,
} from "../../lib/slots.ts";
import { useRoutineRefresh } from "./RefreshProvider.tsx";
import { daysFromRecurRule } from "../../lib/rrule.ts";
import { listOfftimes as defaultListOfftimes } from "../../lib/api-offtimes.ts";
import { listTasks as defaultListTasks } from "../../lib/api-tasks.ts";
import { getSettings as defaultGetSettings } from "../../lib/api-settings.ts";
import {
  blockCompletion,
  blockDate,
  columnWeekday,
  dayOfMonth,
  startOfWeekISO,
  todayISO,
  addDaysISO,
  weekdayOf,
} from "../../lib/completion.ts";
import DayColumn from "./DayColumn.tsx";
import RoutineBlock from "./RoutineBlock.tsx";
import BlockDialog from "./BlockDialog.tsx";
import RolloverDialog from "./RolloverDialog.tsx";
import GenerateCTA from "./GenerateCTA.tsx";
import QuestionsPanel from "./QuestionsPanel.tsx";

/** "HH:MM" → minutes from midnight (NaN-safe fallback to the grid start). */
function minutesOf(hhmm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (match === null) return 7 * 60;
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * The preset's available-hours window, clamped to the 24-hour board. Unset or
 * invalid edges fall back to the default 07:00-23:00 window. Custom opens the
 * whole board (00:00-24:00), which is why "24:00" is a valid end edge.
 */
function gridWindow(
  settings: { availableHoursStart: string; availableHoursEnd: string } | undefined,
): { start: number; end: number } {
  if (settings === undefined) return { start: DAY_START, end: DAY_END };
  const parse = (value: string): number | null => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
    if (match === null) return null;
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours === 24 && minutes === 0) return 24 * 60;
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  };
  const rawStart = parse(settings.availableHoursStart);
  const rawEnd = parse(settings.availableHoursEnd);
  const start = rawStart ?? DAY_START;
  const end = rawEnd ?? DAY_END;
  return end > start
    ? { start, end }
    : { start: DAY_START, end: DAY_END };
}

/** True when a whole hour row sits outside the schedulable window. */
function hourIsOff(hour: number, window: { start: number; end: number }): boolean {
  const start = hour * 60;
  return start + 60 <= window.start || start >= window.end;
}

/** Minutes → zero-padded HH:MM (grid footer). */
function hhmm(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

const WEEK_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const BOARD_ROW_PX = 36;

/** Scroll the planner canvas so `minutes` sits just below the sticky header. */
function scrollBoardTo(
  scroller: HTMLElement | null,
  minutes: number,
  withContext: boolean,
  smooth: boolean,
): void {
  if (scroller === null) return;
  const offset = (minutes / 60) * BOARD_ROW_PX;
  const target = Math.max(0, offset - (withContext ? 54 : 0));
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (smooth && !reduceMotion && typeof scroller.scrollTo === "function") {
    scroller.scrollTo({ top: target, behavior: "smooth" });
  } else {
    scroller.scrollTop = target;
  }
}

/** Editorial masthead: "Dec 13 – 19" + "2026". */
function weekMasthead(windowStart: string): { range: string; year: string } {
  const start = new Date(`${windowStart}T00:00:00`);
  const end = new Date(`${addDaysISO(windowStart, 6)}T00:00:00`);
  const startMonth = WEEK_MONTHS[start.getMonth()];
  const endMonth = WEEK_MONTHS[end.getMonth()];
  const range =
    startMonth === endMonth
      ? `${startMonth} ${start.getDate()}–${end.getDate()}`
      : `${startMonth} ${start.getDate()} – ${endMonth} ${end.getDate()}`;
  return { range, year: String(end.getFullYear()) };
}

export type { RoutineBlock as RoutineBlockView } from "../../lib/api-routine.ts";
import type { RoutineBlock as RoutineBlockView } from "../../lib/api-routine.ts";

/** GET-latest payload as the grid consumes it (questions arm included). */
export type LatestRoutinePayload = LatestRoutine;

export type GridStatus = "loading" | "ready" | "empty" | "questions" | "error";

/**
 * One residual violation from a generate/regenerate response. `blockId` is
 * display metadata only: a dropped block was never persisted, so the id may
 * dangle (Task 22 review carry-forward) and must never be used for lookups.
 */
export interface GenerationViolation {
  rule: string | null;
  blockId: string | null;
  message: string;
}

export interface RoutineGridSnapshot {
  status: GridStatus;
  routineId: string | null;
  version: number | null;
  routineStatus: string | null;
  blocks: RoutineBlockView[];
  questions: string[];
  /** Inline error text — the grid never renders blank or spinner-forever. */
  banner: string | null;
  bannerStatus: number | null;
  /** What the last generation could not auto-fix (Task 23). */
  violations: GenerationViolation[];
  /**
   * Persistent amber warning derived from `violations` (and zero-block
   * drafts). Separate from `banner` — it is not an error and never blocks
   * interaction; it survives the automatic refetch that follows a generation.
   */
  violationBanner: string | null;
  /** Task lookup for block labels/types (title + obligation/hobby). */
  tasks: Record<
    string,
    { title: string; type: "obligation" | "hobby"; description: string }
  >;
  /** Off-time bands per day number (0 = Sunday). */
  bands: Record<number, Array<{ id: string; title: string; start: number; end: number }>>;
  /** The preset's schedulable window, clamped to the grid. */
  window: { start: number; end: number };
  /** Sunday anchoring the displayed week, YYYY-MM-DD. */
  weekStart: string;
  /** Completed block occurrences for the displayed week. */
  submissions: Array<{ blockId: string; day: string }>;
}

export interface RoutineGridDeps {
  getLatestRoutine: (
    weekStart?: string,
    seedCurrent?: boolean,
  ) => Promise<LatestRoutinePayload>;
  patchBlock: (
    routineId: string,
    blockId: string,
    body: PatchBlockBody,
  ) => Promise<{ block: RoutineBlockView }>;
  setBlock?: (
    routineId: string,
    blockId: string,
    body: { day: number; startMinutes: number; endMinutes: number },
  ) => Promise<{ block: RoutineBlockView }>;
  listTasks?: () => Promise<{
    tasks: Array<{ id: string; title: string; type: string; description: string }>;
  }>;
  listOfftimes?: () => Promise<{
    fixedEvents: Array<{
      id: string;
      title: string;
      recurRule: string;
      startTime: string;
      durationMinutes: number;
    }>;
  }>;
  getSettings?: () => Promise<{
    settings: { availableHoursStart: string; availableHoursEnd: string };
  }>;
  listSubmissions?: (
    fromISO: string,
    toISO: string,
  ) => Promise<{ submissions: Array<{ blockId: string; day: string }> }>;
  setSubmission?: (
    routineId: string,
    blockId: string,
    day: string,
    submitted: boolean,
  ) => Promise<unknown>;
  updateTask?: (
    taskId: string,
    patch: { title?: string; description?: string },
  ) => Promise<{
    task: { id: string; title: string; description: string; type: string };
  }>;
  notify?: (snapshot: RoutineGridSnapshot) => void;
}

export const INITIAL_SNAPSHOT: RoutineGridSnapshot = {
  status: "loading",
  routineId: null,
  version: null,
  routineStatus: null,
  blocks: [],
  questions: [],
  banner: null,
  bannerStatus: null,
  violations: [],
  violationBanner: null,
  tasks: {},
  bands: {},
  window: { start: DAY_START, end: DAY_END },
  weekStart: startOfWeekISO(todayISO()),
  submissions: [],
};

/** Zero-block headline — an empty draft is a degradation, never a clean week. */
export const NO_BLOCKS_SURVIVED = "No blocks survived the schedule window";

function statusOf(error: unknown): number | null {
  return error instanceof ApiError ? error.status : null;
}

function bannerFor(error: unknown, fallback: string): string {
  const status = statusOf(error);
  if (status === 429) {
    return "Rate limited — the assistant is busy. Wait a minute, then try again.";
  }
  if (status !== null && status >= 500) {
    return "Generation failed — please try again.";
  }
  if (error instanceof Error && error.message.length > 0) return error.message;
  return fallback;
}

/**
 * Defensive residual normalizer: the worker emits `{ rule, blockId, message }`
 * objects, but a plain string (or a partial record) must not crash the grid.
 */
function normalizeViolations(raw: unknown): GenerationViolation[] {
  if (!Array.isArray(raw)) return [];
  const out: GenerationViolation[] = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      if (entry.length > 0) {
        out.push({ rule: null, blockId: null, message: entry });
      }
      continue;
    }
    if (entry === null || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const message = typeof record["message"] === "string" ? record["message"] : "";
    if (message.length === 0) continue;
    out.push({
      rule: typeof record["rule"] === "string" ? record["rule"] : null,
      blockId: typeof record["blockId"] === "string" ? record["blockId"] : null,
      message,
    });
  }
  return out;
}

function violationBannerText(
  violations: GenerationViolation[],
  zeroBlocks: boolean,
): string | null {
  if (violations.length === 0) {
    return zeroBlocks
      ? `${NO_BLOCKS_SURVIVED} — this draft has no blocks. Regenerate or widen the window.`
      : null;
  }
  const headline = `${violations.length} issue(s) could not be auto-fixed: ${violations[0].message}`;
  const more = violations.length > 1 ? "…" : "";
  return zeroBlocks ? `${NO_BLOCKS_SURVIVED} — ${headline}${more}` : `${headline}${more}`;
}

function withViolationWarning(
  base: RoutineGridSnapshot,
  violations: GenerationViolation[],
  zeroBlocks: boolean,
): RoutineGridSnapshot {
  return {
    ...base,
    violations,
    violationBanner: violationBannerText(violations, zeroBlocks),
  };
}

function normalizeQuestions(
  questions: LatestRoutinePayload["questions"],
): string[] {
  if (!Array.isArray(questions)) return [];
  const out: string[] = [];
  for (const item of questions) {
    if (typeof item === "string") {
      if (item.length > 0) out.push(item);
    } else if (item && typeof item.question === "string" && item.question.length > 0) {
      out.push(item.question);
    }
  }
  return out;
}

export interface RoutineGridController {
  getSnapshot: () => RoutineGridSnapshot;
  load: (weekStart?: string) => Promise<void>;
  /** Re-anchor the grid to a different week and refetch its submissions. */
  setWeek: (weekStart: string) => Promise<void>;
  /**
   * Manual reload — Task 6 calls this after chat `changes`. A manual refresh
   * also clears the Task 23 generation warning (it survives `load()` refetches
   * but not an explicit reload).
   */
  refresh: () => Promise<void>;
  /**
   * Records a generate/regenerate response. Clean draft → clears the warning;
   * residual violations → persistent amber banner (count + first message).
   * `needs_questions` wrote no routine, so the previous warning stays.
   */
  reportGeneration: (result: GenerateRoutineResult) => void;
  moveBlock: (blockId: string, day: number, startMinutes: number) => Promise<void>;
  resizeBlock: (
    blockId: string,
    edge: ResizeEdge,
    proposedMinutes: number,
  ) => Promise<void>;
  /** Exact placement from the block dialog (minute precision). */
  setBlock: (
    blockId: string,
    day: number,
    startMinutes: number,
    endMinutes: number,
  ) => Promise<void>;
  /** Mark/unmark one block occurrence (the dialog's Submit button). */
  setSubmission: (
    blockId: string,
    day: string,
    submitted: boolean,
  ) => Promise<void>;
  /** Edit a task's title/description from the block dialog. */
  updateTask: (
    taskId: string,
    patch: { title?: string; description?: string },
  ) => Promise<void>;
  showQuestions: (questions: LatestRoutinePayload["questions"]) => void;
}

export function createRoutineGridController(
  deps: RoutineGridDeps,
): RoutineGridController {
  let snapshot: RoutineGridSnapshot = { ...INITIAL_SNAPSHOT };

  function emit(next: RoutineGridSnapshot): void {
    snapshot = next;
    deps.notify?.(next);
  }

  async function load(weekStart?: string): Promise<void> {
    const anchored = weekStart ?? snapshot.weekStart;
    emit({ ...snapshot, status: "loading", banner: null, bannerStatus: null });
    try {
      const [latest, taskPayload, offtimePayload, settingsPayload, submissionPayload] =
        await Promise.all([
          deps.getLatestRoutine(anchored, anchored === startOfWeekISO(todayISO())),
          deps.listTasks?.() ?? Promise.resolve({ tasks: [] }),
          deps.listOfftimes?.() ?? Promise.resolve({ fixedEvents: [] }),
          deps.getSettings?.() ?? Promise.resolve(undefined),
          deps.listSubmissions?.(anchored, addDaysISO(anchored, 6)) ??
            Promise.resolve({ submissions: [] }),
        ]);
      const window = gridWindow(settingsPayload?.settings);
      const submissions = submissionPayload.submissions;
      const base = { ...snapshot, window, submissions, weekStart: anchored };
      const tasks: RoutineGridSnapshot["tasks"] = {};
      for (const task of taskPayload.tasks) {
        tasks[task.id] = {
          title: task.title,
          type: task.type === "obligation" ? "obligation" : "hobby",
          description: task.description,
        };
      }
      const bands: RoutineGridSnapshot["bands"] = {};
      for (const event of offtimePayload.fixedEvents) {
        const start = minutesOf(event.startTime);
        const end = start + event.durationMinutes;
        for (const day of daysFromRecurRule(event.recurRule)) {
          (bands[day] ??= []).push({
            id: event.id,
            title: event.title,
            start,
            end,
          });
        }
      }
      if (latest.status === "none") {
        // The routine was reset/removed — nothing is left to warn about.
        emit({
          ...INITIAL_SNAPSHOT,
          status: "empty",
          routineStatus: "none",
          tasks,
          bands,
          window,
          submissions,
          weekStart: anchored,
        });
        return;
      }
      if (latest.status === "needs_questions") {
        emit({
          ...base,
          status: "questions",
          routineId: latest.routineId,
          version: latest.version,
          routineStatus: latest.status,
          blocks: [],
          questions: normalizeQuestions(latest.questions),
          banner: null,
          bannerStatus: null,
          tasks,
          bands,
        });
        return;
      }
      // A draft that persisted with ZERO blocks is a fully-dropped schedule —
      // say so, even on a fresh page load with no retained report.
      emit(
        withViolationWarning(
          {
            ...base,
            status: "ready",
            routineId: latest.routineId,
            version: latest.version,
            routineStatus: latest.status,
            blocks: latest.blocks,
            questions: [],
            banner: null,
            bannerStatus: null,
            tasks,
            bands,
          },
          snapshot.violations,
          latest.status === "draft" && latest.blocks.length === 0,
        ),
      );
    } catch (error: unknown) {
      emit({
        ...snapshot,
        status: "error",
        routineId: null,
        version: null,
        routineStatus: null,
        blocks: [],
        questions: [],
        banner: bannerFor(error, "Could not load the routine."),
        bannerStatus: statusOf(error),
      });
    }
  }

  /**
   * Task 23. The generate response's `blocks` are the persisted draft (Task 22
   * sanitized them), so they replace the grid immediately; the residual
   * violations become the persistent warning. The ids inside a residual are
   * NEVER resolved against `blocks` — a dropped block has no row any more.
   */
  function reportGeneration(result: GenerateRoutineResult): void {
    // `needs_questions` persisted nothing: keep the last warning honest.
    if (result.status !== "draft") return;
    let violations = normalizeViolations(result.violations);
    if (violations.length === 0) violations = normalizeViolations(result.residual);
    const zeroBlocks = Array.isArray(result.blocks) && result.blocks.length === 0;
    emit(
      withViolationWarning(
        {
          ...snapshot,
          status: "ready",
          routineId: result.routineId ?? snapshot.routineId,
          version: result.version ?? snapshot.version,
          routineStatus: "draft",
          blocks: Array.isArray(result.blocks) ? result.blocks : snapshot.blocks,
          questions: [],
          banner: null,
          bannerStatus: null,
        },
        violations,
        zeroBlocks,
      ),
    );
  }

  async function persistOptimistic(
    blockId: string,
    optimistic: (block: RoutineBlockView) => RoutineBlockView,
    body: PatchBlockBody,
  ): Promise<void> {
    const before = snapshot;
    if (before.routineId === null) return;
    const current = before.blocks.find((block) => block.id === blockId);
    if (!current) return;
    const previous = before.blocks;
    emit({
      ...before,
      blocks: previous.map((block) =>
        block.id === blockId ? optimistic(block) : block,
      ),
      banner: null,
      bannerStatus: null,
    });
    try {
      const { block } = await deps.patchBlock(before.routineId, blockId, body);
      const latest = snapshot;
      emit({
        ...latest,
        blocks: latest.blocks.map((row) => (row.id === blockId ? block : row)),
        banner: null,
        bannerStatus: null,
      });
    } catch (error: unknown) {
      // Stale-version write (or any ops 422): roll back to fetched server
      // truth and surface the error inline — never keep the ghost.
      const latest = snapshot;
      emit({
        ...latest,
        blocks: previous,
        banner: bannerFor(error, "Could not save that change."),
        bannerStatus: statusOf(error),
      });
    }
  }

  async function moveBlock(
    blockId: string,
    day: number,
    startMinutes: number,
  ): Promise<void> {
    const current = snapshot.blocks.find((block) => block.id === blockId);
    if (!current || snapshot.routineId === null) return;
    const targetDay = Math.min(Math.max(Math.round(day), 0), 6);
    const duration = Math.max(current.end - current.start, GRID_MINUTES);
    const targetStart = clampToDay(snap15(startMinutes), duration, snapshot.window);
    await persistOptimistic(
      blockId,
      (block) => ({ ...block, day: targetDay, start: targetStart, end: targetStart + duration }),
      { day: targetDay, startMinutes: targetStart },
    );
  }

  async function resizeBlock(
    blockId: string,
    edge: ResizeEdge,
    proposedMinutes: number,
  ): Promise<void> {
    const current = snapshot.blocks.find((block) => block.id === blockId);
    if (!current || snapshot.routineId === null) return;
    const occupants: Span[] = snapshot.blocks
      .filter((block) => block.id !== blockId && block.day === current.day)
      .map((block) => ({ start: block.start, end: block.end }));
    const clamped = clampResize(
      edge,
      proposedMinutes,
      occupants,
      { start: current.start, end: current.end },
      snapshot.window,
    );
    if (edge === "start") {
      await persistOptimistic(
        blockId,
        (block) => ({ ...block, start: clamped }),
        { startMinutes: clamped },
      );
    } else {
      await persistOptimistic(
        blockId,
        (block) => ({ ...block, end: clamped }),
        { endMinutes: clamped },
      );
    }
  }

  async function setBlock(
    blockId: string,
    day: number,
    startMinutes: number,
    endMinutes: number,
  ): Promise<void> {
    const routineId = snapshot.routineId;
    if (routineId === null) return;
    if (deps.setBlock === undefined) return;
    const { block } = await deps.setBlock(routineId, blockId, {
      day,
      startMinutes,
      endMinutes,
    });
    emit({
      ...snapshot,
      blocks: snapshot.blocks.map((row) => (row.id === blockId ? block : row)),
      banner: null,
      bannerStatus: null,
    });
  }

  async function setWeek(weekStart: string): Promise<void> {
    await load(weekStart);
  }

  async function setSubmission(
    blockId: string,
    day: string,
    submitted: boolean,
  ): Promise<void> {
    const routineId = snapshot.routineId;
    if (routineId === null || deps.setSubmission === undefined) return;
    await deps.setSubmission(routineId, blockId, day, submitted);
    const rest = snapshot.submissions.filter(
      (submission) => !(submission.blockId === blockId && submission.day === day),
    );
    emit({
      ...snapshot,
      submissions: submitted ? [...rest, { blockId, day }] : rest,
      banner: null,
      bannerStatus: null,
    });
  }

  async function updateTask(
    taskId: string,
    patch: { title?: string; description?: string },
  ): Promise<void> {
    if (deps.updateTask === undefined) return;
    const { task } = await deps.updateTask(taskId, patch);
    emit({
      ...snapshot,
      tasks: {
        ...snapshot.tasks,
        [taskId]: {
          title: task.title,
          type: task.type === "obligation" ? "obligation" : "hobby",
          description: task.description,
        },
      },
    });
  }

  function showQuestions(questions: LatestRoutinePayload["questions"]): void {
    emit({
      ...snapshot,
      status: "questions",
      blocks: [],
      questions: normalizeQuestions(questions),
      banner: null,
      bannerStatus: null,
    });
  }

  /** Manual reload: refetch AND clear the Task 23 generation warning. */
  async function manualRefresh(): Promise<void> {
    emit({ ...snapshot, violations: [], violationBanner: null });
    await load();
  }

  return {
    getSnapshot: () => snapshot,
    load,
    setWeek,
    refresh: manualRefresh,
    reportGeneration,
    moveBlock,
    resizeBlock,
    setBlock,
    setSubmission,
    updateTask,
    showQuestions,
  };
}

// --- Grid geometry (mockup: 48px hour rows, 15-minute resolution) --------------

export const PX_PER_HOUR = 48;
export const MIN_PER_PX = 60 / PX_PER_HOUR;

const HOURS = Array.from({ length: 24 }, (_, index) => index);

/** Column offsets in the rolling window: 0 = today, 6 = six days ahead. */
const COLUMNS = [0, 1, 2, 3, 4, 5, 6] as const;

/** 24-hour canvas, 12-hour labels: 12 AM, 1 AM, ... 12 PM, ... 11 PM. */
function hourLabel(hour: number): string {
  const suffix = hour < 12 ? "AM" : "PM";
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display} ${suffix}`;
}

export interface GridMetrics {
  toMinutes: (clientY: number) => number;
  columnIndexAt: (clientX: number) => number;
}

export function useGridMetrics(
  gridRef: React.RefObject<HTMLDivElement | null>,
): GridMetrics {
  function rect(): DOMRect | null {
    return gridRef.current?.getBoundingClientRect() ?? null;
  }
  return {
    toMinutes: (clientY: number) => {
      const box = rect();
      const HEADER = 64; // sticky day-name row
      if (!box || box.height <= HEADER) return 7 * 60;
      const ratio = (clientY - box.top - HEADER) / (box.height - HEADER);
      const minutes = Math.round(ratio * 24 * 60);
      return Math.min(Math.max(minutes, 0), 24 * 60);
    },
    columnIndexAt: (clientX: number) => {
      const box = rect();
      if (!box || box.width <= 40) return 0;
      const gutter = 40;
      const columnWidth = (box.width - gutter) / 7;
      const index = Math.floor((clientX - box.left - gutter) / columnWidth);
      return Math.min(Math.max(index, 0), 6);
    },
  };
}

export { applyDrag };

export interface WeekGridProps {
  /** Opens the Tasks popup from the week bar, scoped to the viewed week. */
  onOpenTasks?: (weekStart: string) => void;
}

export default function WeekGrid({ onOpenTasks }: WeekGridProps = {}): React.ReactElement {
  const { version, refresh } = useRoutineRefresh();
  const [snapshot, setSnapshot] = useState<RoutineGridSnapshot>({
    ...INITIAL_SNAPSHOT,
  });
  const gridRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  /** Week whose initial canvas scroll has already been placed. */
  const scrolledWeekRef = useRef<string | null>(null);
  const metrics = useGridMetrics(gridRef);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [seedBusy, setSeedBusy] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [following, setFollowing] = useState(true);
  const [, setClock] = useState(0);
  const [rollover, setRollover] = useState<{
    from: string;
    to: string;
    blocks: Array<{ id: string; start: number }>;
  } | null>(null);
  const [rolloverPending, setRolloverPending] = useState(false);
  const [rolloverError, setRolloverError] = useState<string | null>(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const followingRef = useRef(following);
  followingRef.current = following;
  /** Date of the last day-change check, so one prompt per new day. */
  const lastTodayRef = useRef(todayISO());
  const rolloverRef = useRef(rollover);
  rolloverRef.current = rollover;
  const [controller] = useState<RoutineGridController>(() =>
    createRoutineGridController({
      getLatestRoutine: defaultGetLatest,
      patchBlock: defaultPatchBlock,
      setBlock: defaultSetBlock,
      listTasks: defaultListTasks,
      listOfftimes: defaultListOfftimes,
      getSettings: defaultGetSettings,
      listSubmissions: defaultListSubmissions,
      setSubmission: defaultSetSubmission,
      updateTask: defaultUpdateTask,
      notify: (next) => setSnapshot(next),
    }),
  );

  /**
   * Midnight rollover: when the anchored day is in the past, shift the window
   * to today and offer to move the outgoing day's unsubmitted blocks. Runs on
   * an interval and when the tab becomes visible; only while following today.
   */
  function checkRollover(): void {
    if (!followingRef.current) return;
    if (rolloverRef.current !== null) return;
    const current = snapshotRef.current;
    const today = todayISO();
    const currentStart = startOfWeekISO(today);
    // A new calendar week: move the view to Sunday. The new week is empty (or
    // auto-fills from the routine template because it is the current week).
    if (current.weekStart < currentStart) {
      lastTodayRef.current = today;
      void controller.setWeek(currentStart);
      return;
    }
    if (current.weekStart !== currentStart) return;
    // One prompt per new day. Sunday would cross weeks, so it is skipped.
    if (lastTodayRef.current === today) return;
    lastTodayRef.current = today;
    const yesterday = addDaysISO(today, -1);
    if (yesterday < currentStart) return;
    const fromWeekday = weekdayOf(yesterday);
    const unfinished = current.blocks
      .filter((block) => block.day === fromWeekday)
      .filter(
        (block) =>
          !current.submissions.some(
            (submission) =>
              submission.blockId === block.id && submission.day === yesterday,
          ),
      )
      .map((block) => ({ id: block.id, start: block.start }));
    if (unfinished.length > 0) {
      setRollover({ from: yesterday, to: today, blocks: unfinished });
    }
  }

  useEffect(() => {
    void controller.load().then(() => checkRollover());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, controller]);

  // Returning to the tab re-reads server truth — mutations made elsewhere
  // (chat, another tab) must not require a manual reload.
  useEffect(() => {
    function onVisible(): void {
      if (document.visibilityState !== "visible") return;
      void controller.load().then(() => checkRollover());
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller]);

  // Rolling window: tick the clock so the now-line moves, and roll the window
  // forward when a day ends (with the unfinished-task prompt).
  useEffect(() => {
    const id = window.setInterval(() => {
      setClock((value) => value + 1);
      checkRollover();
    }, 30_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller]);

  function columnDay(displayIndex: number): number {
    return columnWeekday(snapshot.weekStart, displayIndex);
  }

  function handleMove(blockId: string, day: number, startMinutes: number): void {
    // A day that has ended is closed: no new blocks, no moves into it.
    if (blockDate(snapshot.weekStart, day) < todayISO()) return;
    void controller.moveBlock(blockId, day, startMinutes);
  }

  function handleResize(blockId: string, edge: ResizeEdge, proposed: number): void {
    const block = snapshot.blocks.find((row) => row.id === blockId);
    if (
      block === undefined ||
      blockDate(snapshot.weekStart, block.day) < todayISO()
    ) {
      return;
    }
    void controller.resizeBlock(blockId, edge, proposed);
  }

  const selectedBlock =
    selectedBlockId === null
      ? null
      : snapshot.blocks.find((block) => block.id === selectedBlockId) ?? null;
  const selectedTask =
    selectedBlock?.taskId === null || selectedBlock?.taskId === undefined
      ? undefined
      : snapshot.tasks[selectedBlock.taskId];
  const selectedDate =
    selectedBlock === null
      ? null
      : blockDate(snapshot.weekStart, selectedBlock.day);
  const selectedSubmitted =
    selectedBlock !== null &&
    selectedDate !== null &&
    snapshot.submissions.some(
      (submission) =>
        submission.blockId === selectedBlock.id && submission.day === selectedDate,
    );

  function shiftWeek(days: number): void {
    setFollowing(false);
    setSeedError(null);
    void controller.setWeek(addDaysISO(snapshot.weekStart, days));
  }

  function goToday(): void {
    setFollowing(true);
    setSeedError(null);
    void controller.setWeek(startOfWeekISO(todayISO()));
  }

  function jumpToNow(): void {
    const now = new Date();
    scrollBoardTo(scrollRef.current, now.getHours() * 60 + now.getMinutes(), true, true);
  }

  // Place the canvas on first render of each week: now when today is inside
  // the window, otherwise the window start. Re-renders and refreshes same week
  // never re-scroll the user.
  useLayoutEffect(() => {
    if (snapshot.status !== "ready" || snapshot.blocks.length === 0) {
      scrolledWeekRef.current = null;
      return;
    }
    const key = snapshot.weekStart;
    if (scrolledWeekRef.current === key) return;
    const scroller = scrollRef.current;
    if (scroller === null) return;
    scrolledWeekRef.current = key;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const isCurrent = key === startOfWeekISO(todayISO());
    const inWindow =
      nowMinutes >= snapshot.window.start && nowMinutes <= snapshot.window.end;
    const targetMinutes = isCurrent && inWindow ? nowMinutes : snapshot.window.start;
    const withContext = isCurrent && inWindow;
    scrollBoardTo(scroller, targetMinutes, withContext, false);
    // If the canvas was still settling its flex height on the first frame,
    // apply once more after paint before the user can scroll.
    const frame = window.requestAnimationFrame(() => {
      if (scrolledWeekRef.current === key) {
        scrollBoardTo(scroller, targetMinutes, withContext, false);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    snapshot.status,
    snapshot.blocks.length,
    snapshot.weekStart,
    snapshot.window.start,
    snapshot.window.end,
  ]);

  /** Explicitly fill an empty week from the routine or the previous week. */
  async function seedFrom(source: WeekSeedSource): Promise<void> {
    if (snapshot.routineId === null || seedBusy) return;
    setSeedBusy(true);
    setSeedError(null);
    try {
      const { blocks } = await defaultSeedWeek(
        snapshot.routineId,
        snapshot.weekStart,
        source,
      );
      if (blocks.length === 0) {
        setSeedError("There is nothing to copy yet — add a task first.");
      } else {
        await controller.load();
      }
    } catch (error: unknown) {
      setSeedError(
        error instanceof Error && error.message.length > 0
          ? error.message
          : "Could not fill this week.",
      );
    } finally {
      setSeedBusy(false);
    }
  }

  async function moveRollover(): Promise<void> {
    if (rollover === null) return;
    setRolloverPending(true);
    setRolloverError(null);
    const targetWeekday = weekdayOf(rollover.to);
    for (const item of rollover.blocks) {
      await controller.moveBlock(item.id, targetWeekday, item.start);
    }
    setRolloverPending(false);
    setRollover(null);
  }

  function declineRollover(): void {
    setRollover(null);
    setRolloverError(null);
  }

  async function handleSetBlock(
    day: number,
    startMinutes: number,
    endMinutes: number,
  ): Promise<void> {
    if (selectedBlock === null) return;
    if (blockDate(snapshot.weekStart, day) < todayISO()) {
      throw new Error("That day has passed. Pick today or a later day.");
    }
    await controller.setBlock(selectedBlock.id, day, startMinutes, endMinutes);
    setSelectedBlockId(null);
  }

  // Per-day capacity for the column headers (window minus off-times and blocks).
  function statsFor(day: number): { free: number; ratio: number } {
    const windowMinutes = snapshot.window.end - snapshot.window.start;
    const busy =
      snapshot.blocks
        .filter((block) => block.day === day)
        .reduce((sum, block) => sum + (block.end - block.start), 0) +
      (snapshot.bands[day] ?? []).reduce((sum, band) => sum + (band.end - band.start), 0);
    const free = Math.max(0, windowMinutes - busy);
    return { free, ratio: Math.round(Math.min(100, (busy / windowMinutes) * 100)) };
  }

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const today = todayISO();
  const currentWeekStart = startOfWeekISO(today);
  const todayWeekday = weekdayOf(today);
  const isCurrentWindow = snapshot.weekStart === currentWeekStart;
  const isPastWindow = snapshot.weekStart < currentWeekStart;
  const firstWeekday = columnWeekday(snapshot.weekStart, 0);
  const showNow = isCurrentWindow && nowMinutes >= 0 && nowMinutes <= 24 * 60;
  const weekMinutes = snapshot.blocks.reduce((sum, block) => sum + (block.end - block.start), 0);
  const masthead = weekMasthead(snapshot.weekStart);

  return (
    <div className="grid-wrap">
      <header className="weekbar">
        <div className="week-title">
          <h2
            className="week-range"
            aria-label={`Week of ${masthead.range}, ${masthead.year}`}
          >
            <span aria-hidden="true">{masthead.range}</span>
            <span className="week-year" aria-hidden="true">
              {masthead.year}
            </span>
          </h2>
        </div>
        <span className="weekbar-spacer" />
        <div className="week-actions">
          <div className="week-pager" role="group" aria-label="Week navigation">
            <button
              className="week-step"
              type="button"
              aria-label="Previous week"
              onClick={() => shiftWeek(-7)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m14.5 6-6 6 6 6" />
              </svg>
            </button>
            <button
              className="week-step"
              type="button"
              aria-label="Next week"
              onClick={() => shiftWeek(7)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m9.5 6 6 6-6 6" />
              </svg>
            </button>
          </div>
          {isCurrentWindow ? (
            <button
              className="btn ghost small now-jump"
              type="button"
              title="Scroll to the current time"
              onClick={jumpToNow}
            >
              <span className="now-dot" aria-hidden="true" />
              Now
            </button>
          ) : (
            <button
              className="btn ghost small"
              type="button"
              onClick={goToday}
            >
              Today
            </button>
          )}
          {isPastWindow ? <span className="past-badge">Read-only</span> : null}
          {onOpenTasks && !isPastWindow ? (
            <button
              className="btn primary small week-tasks"
              type="button"
              onClick={() => onOpenTasks(snapshot.weekStart)}
            >
              Tasks
            </button>
          ) : null}
        </div>
      </header>
      {snapshot.banner ? (
        <div
          role="alert"
          className="add-err"
          style={{ margin: "0 14px 12px" }}
        >
          {snapshot.banner}
        </div>
      ) : null}
      {snapshot.violationBanner ? (
        // Task 23: persistent amber warning (existing tokens only — `.add-err`
        // shape, `var(--accent)` text) above the grid. It never blocks
        // interaction; a manual refresh clears it.
        <div
          role="status"
          aria-live="polite"
          className="add-err warn"
          style={{
            margin: "0 18px 12px",
            display: "flex",
            alignItems: "baseline",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span style={{ flex: 1, minWidth: 220 }}>{snapshot.violationBanner}</span>
          <button
            className="btn ghost small"
            type="button"
            onClick={() => void controller.refresh()}
          >
            Refresh
          </button>
        </div>
      ) : null}
      {snapshot.status === "loading" ? (
        <p className="note" style={{ padding: "0 14px 16px" }}>Loading the week…</p>
      ) : null}
      {snapshot.status === "empty" ? (
        <div style={{ padding: "0 14px 16px" }}>
          <GenerateCTA
            onChanged={refresh}
            onQuestions={controller.showQuestions}
            onGenerated={controller.reportGeneration}
          />
        </div>
      ) : null}
      {snapshot.status === "questions" ? (
        <div style={{ padding: "0 14px 16px" }}>
          <QuestionsPanel
            questions={snapshot.questions}
            onChanged={refresh}
            onQuestions={controller.showQuestions}
            onGenerated={controller.reportGeneration}
          />
        </div>
      ) : null}
      {snapshot.status === "error" ? (
        <div style={{ padding: "0 14px 16px" }}>
          <button className="btn primary" type="button" onClick={refresh}>
            Retry
          </button>
        </div>
      ) : null}
      {snapshot.status === "ready" && snapshot.blocks.length === 0 ? (
        <div className="empty-week">
          <span className="empty-week-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="18" rx="4" />
              <path d="M8 2v4M16 2v4M3 10h18M12 14v5M9.5 16.5h5" />
            </svg>
          </span>
          <h3>{isPastWindow ? "No routine recorded" : "This week is empty"}</h3>
          <p className="sub">
            {isPastWindow
              ? "Past weeks are view-only. There is no saved routine for this week."
              : "Start fresh with a task, or copy a schedule into this week. Anything you change here stays in this week."}
          </p>
          {!isPastWindow && seedError !== null ? (
            <div role="alert" className="add-err">
              {seedError}
            </div>
          ) : null}
          {isPastWindow ? null : (
            <div className="empty-week-actions">
              <button
                className="btn primary"
                type="button"
                disabled={seedBusy}
                onClick={() => void seedFrom("template")}
              >
                {seedBusy ? "Copying…" : "Use routine"}
              </button>
              <button
                className="btn"
                type="button"
                disabled={seedBusy}
                onClick={() => void seedFrom("previous")}
              >
                Copy previous week
              </button>
              {onOpenTasks ? (
                <button
                  className="btn ghost"
                  type="button"
                  disabled={seedBusy}
                  onClick={() => onOpenTasks(snapshot.weekStart)}
                >
                  Add a task
                </button>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
      {snapshot.status === "ready" && snapshot.blocks.length > 0 ? (
        <div className="grid-scroll" ref={scrollRef}>
          <div className="grid" ref={gridRef}>
            <div className="corner" />
            {COLUMNS.map((offset) => {
              const weekday = columnWeekday(snapshot.weekStart, offset);
              const stats = statsFor(weekday);
              return (
                <DayColumn.Header
                  key={offset}
                  day={weekday}
                  displayIndex={offset}
                  freeMinutes={stats.free}
                  busyRatio={stats.ratio}
                  dateNumber={dayOfMonth(snapshot.weekStart, offset)}
                  isToday={isCurrentWindow && weekday === todayWeekday}
                />
              );
            })}
            {HOURS.map((hour) => (
              <div
                key={hour}
                className={`hour${hourIsOff(hour, snapshot.window) ? " off" : ""}`}
                style={{ gridRow: hour + 2 }}
              >
                {hourLabel(hour)}
              </div>
            ))}
            {COLUMNS.map((offset) => (
              <DayColumn
                key={offset}
                day={columnWeekday(snapshot.weekStart, offset)}
                displayIndex={offset}
                bands={snapshot.bands[columnWeekday(snapshot.weekStart, offset)]}
                windowStart={snapshot.window.start}
                windowEnd={snapshot.window.end}
                isToday={isCurrentWindow && columnWeekday(snapshot.weekStart, offset) === todayWeekday}
              />
            ))}
            {snapshot.blocks.map((block) => {
              const columnIndex = (block.day - firstWeekday + 7) % 7;
              return (
                <RoutineBlock
                  key={block.id}
                  block={block}
                  task={block.taskId === null ? undefined : snapshot.tasks[block.taskId]}
                  displayIndex={columnIndex >= 0 ? columnIndex : 0}
                  occupants={snapshot.blocks
                    .filter((other) => other.id !== block.id && other.day === block.day)
                    .map((other) => ({ start: other.start, end: other.end }))}
                  windowStart={snapshot.window.start}
                  windowEnd={snapshot.window.end}
                  columnForDay={(weekday) => (weekday - firstWeekday + 7) % 7}
                  draft={snapshot.routineStatus !== "active"}
                  status={blockCompletion(block, snapshot.submissions, snapshot.weekStart)}
                  metrics={metrics}
                  columnDay={columnDay}
                  readOnly={isPastWindow}
                  onMove={handleMove}
                  onResize={handleResize}
                  onSelect={setSelectedBlockId}
                />
              );
            })}
            {showNow ? (
              <div
                className="nowline"
                aria-hidden="true"
                title={`Now ${String(Math.floor(nowMinutes / 60)).padStart(2, "0")}:${String(nowMinutes % 60).padStart(2, "0")}`}
                style={{
                  gridRow: Math.floor(nowMinutes / 60) + 2,
                  marginTop: `${Math.round(((nowMinutes % 60) * 36) / 60)}px`,
                }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
      <footer className="board-foot">
        <div className="legend">
          <span className="l-ob"><i></i>Obligation</span>
          <span className="l-hob"><i></i>Hobby</span>
          <span className="l-draft"><i></i>Proposed</span>
          <span className="l-off"><i></i>Commitment</span>
          <span className="l-now"><i></i>Now</span>
        </div>
        <span className="board-stats">
          {snapshot.blocks.length} blocks · {formatDuration(weekMinutes)} scheduled ·{" "}
          {hhmm(snapshot.window.start)}–{hhmm(snapshot.window.end)}
        </span>
      </footer>
      {selectedBlock !== null ? (
        <BlockDialog
          block={selectedBlock}
          task={selectedTask}
          dayWindow={snapshot.window}
          date={selectedDate ?? snapshot.weekStart}
          dateForDay={(weekday) => blockDate(snapshot.weekStart, weekday)}
          submitted={selectedSubmitted}
          onToggleSubmission={(submitted) => {
            if (selectedDate === null) return;
            void controller.setSubmission(selectedBlock.id, selectedDate, submitted);
          }}
          onSaveTask={async (title, description) => {
            if (selectedBlock.taskId === null) return;
            await controller.updateTask(selectedBlock.taskId, { title, description });
          }}
          onClose={() => setSelectedBlockId(null)}
          onSave={handleSetBlock}
        />
      ) : null}
      {rollover !== null ? (
        <RolloverDialog
          fromISO={rollover.from}
          toISO={rollover.to}
          count={rollover.blocks.length}
          pending={rolloverPending}
          error={rolloverError}
          onMove={() => void moveRollover()}
          onDecline={declineRollover}
        />
      ) : null}
    </div>
  );
}
