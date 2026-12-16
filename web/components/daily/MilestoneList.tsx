// Daily milestone list + the framework-free screen controller.
//
// Data flows server-first: `load(dayISO)` lists the day's milestones; an
// EMPTY today auto-generates exactly once per session per user
// (`GenerationGuard` — a day that generates `[]`, and a malformed-output 422,
// both mark the guard so the second mount never re-calls the gateway — Review
// Focus #5). Non-today days never auto-generate: empty renders "No milestones"
// with no CTA (generation is today-only, spec §3.4). Ticks are optimistic with
// rollback to fetched server truth on PATCH reject; `source` travels verbatim
// into the provenance line. Proof attach extracts client-side (Task 4) and
// stores `{ filename, text }`.
//
// The controller owns the contract headlessly (Task 5/6 precedent); the
// default export is the thin React shell over the real API deps.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ApiError } from "../../lib/api.ts";
import {
  addMilestoneDocument as defaultAddMilestoneDocument,
  generateMilestones as defaultGenerateMilestones,
  listMilestoneDocuments as defaultListMilestoneDocuments,
  listMilestones as defaultListMilestones,
  setMilestoneDone as defaultSetMilestoneDone,
  type GenerateMilestonesResult,
  type Milestone,
} from "../../lib/api-milestones.ts";
import {
  extractDocument as defaultExtractDocument,
} from "../../lib/extract.ts";
import {
  hasAttempted,
  markAttempted,
  todayISO as realTodayISO,
} from "./GenerationGuard.ts";
import MilestoneRow from "./MilestoneRow.tsx";

/** Controller view of a milestone (the worker row, documents inlined). */
export type MilestoneView = Milestone;

export type DailyScreenStatus = "loading" | "ready" | "empty" | "error";

export interface DailyScreenSnapshot {
  status: DailyScreenStatus;
  dayISO: string;
  milestones: MilestoneView[];
  /** Progress header: `doneCount` of `totalCount` milestones. */
  doneCount: number;
  totalCount: number;
  /** A generate call is in flight (today-first-open path). */
  generating: boolean;
  /** Inline error text — the screen never blanks or spinner-loops. */
  banner: string | null;
  bannerStatus: number | null;
}

export interface DailyScreenDeps {
  /** Guard namespace: one generate attempt per user per day per session. */
  userId: string;
  listMilestones: (dayISO: string) => Promise<{ milestones: MilestoneView[] }>;
  generateMilestones: (
    dayISO?: string,
  ) => Promise<GenerateMilestonesResult>;
  setMilestoneDone: (
    id: string,
    done: boolean,
  ) => Promise<{ milestone: MilestoneView }>;
  addMilestoneDocument: (
    id: string,
    input: { filename: string; text: string },
  ) => Promise<unknown>;
  listMilestoneDocuments: (
    id: string,
  ) => Promise<{ documents: Array<{ id: string; filename: string }> }>;
  extractDocument: (file: File) => Promise<{ filename: string; text: string }>;
  getToday?: () => string;
  notify?: (snapshot: DailyScreenSnapshot) => void;
}

export interface DailyScreenController {
  getSnapshot: () => DailyScreenSnapshot;
  load: (dayISO: string) => Promise<void>;
  toggleDone: (id: string) => Promise<void>;
  attachProof: (id: string, file: File) => Promise<void>;
}

function initialSnapshot(dayISO: string): DailyScreenSnapshot {
  return {
    status: "loading",
    dayISO,
    milestones: [],
    doneCount: 0,
    totalCount: 0,
    generating: false,
    banner: null,
    bannerStatus: null,
  };
}

function statusOf(error: unknown): number | null {
  return error instanceof ApiError ? error.status : null;
}

function withProgress(
  snapshot: DailyScreenSnapshot,
  milestones: MilestoneView[],
): DailyScreenSnapshot {
  const doneCount = milestones.filter((row) => row.done).length;
  return {
    ...snapshot,
    milestones,
    doneCount,
    totalCount: milestones.length,
  };
}

export function createDailyScreenController(
  deps: DailyScreenDeps,
): DailyScreenController {
  const getToday = deps.getToday ?? realTodayISO;
  let snapshot: DailyScreenSnapshot = initialSnapshot(getToday());

  function emit(next: DailyScreenSnapshot): void {
    snapshot = next;
    deps.notify?.(next);
  }

  async function load(dayISO: string): Promise<void> {
    emit({ ...initialSnapshot(dayISO) });
    let milestones: MilestoneView[];
    try {
      ({ milestones } = await deps.listMilestones(dayISO));
    } catch (error: unknown) {
      emit({
        ...initialSnapshot(dayISO),
        status: "error",
        banner:
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Could not load milestones.",
        bannerStatus: statusOf(error),
      });
      return;
    }
    if (milestones.length > 0) {
      emit({ ...withProgress(initialSnapshot(dayISO), milestones), status: "ready" });
      return;
    }
    // Empty day: only TODAY auto-generates, and only once per session —
    // the guard covers the 201-zero-rows day and the malformed-output 422
    // (Review Focus #5). Anything else is "No milestones", no CTA.
    if (dayISO !== getToday() || hasAttempted(deps.userId, dayISO)) {
      emit({ ...initialSnapshot(dayISO), status: "empty" });
      return;
    }
    emit({ ...initialSnapshot(dayISO), generating: true });
    try {
      await deps.generateMilestones(dayISO);
    } catch (error: unknown) {
      markAttempted(deps.userId, dayISO);
      emit({
        ...initialSnapshot(dayISO),
        status: "empty",
        banner:
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Could not generate milestones.",
        bannerStatus: statusOf(error),
      });
      return;
    }
    markAttempted(deps.userId, dayISO);
    try {
      ({ milestones } = await deps.listMilestones(dayISO));
    } catch (error: unknown) {
      emit({
        ...initialSnapshot(dayISO),
        status: "error",
        banner:
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Could not load milestones.",
        bannerStatus: statusOf(error),
      });
      return;
    }
    if (milestones.length === 0) {
      emit({ ...initialSnapshot(dayISO), status: "empty" });
      return;
    }
    emit({ ...withProgress(initialSnapshot(dayISO), milestones), status: "ready" });
  }

  async function toggleDone(id: string): Promise<void> {
    const current = snapshot.milestones.find((row) => row.id === id);
    if (!current) return;
    const next = !current.done;
    const previous = snapshot.milestones;
    // Optimistic flip; reconciled with the PATCH response, rolled back to
    // fetched server truth on reject (stale-version 404/422 included).
    emit({
      ...withProgress(
        snapshot,
        previous.map((row) => (row.id === id ? { ...row, done: next } : row)),
      ),
      banner: null,
      bannerStatus: null,
    });
    try {
      const { milestone } = await deps.setMilestoneDone(id, next);
      const latest = snapshot;
      emit({
        ...withProgress(
          latest,
          latest.milestones.map((row) => (row.id === id ? milestone : row)),
        ),
        banner: null,
        bannerStatus: null,
      });
    } catch (error: unknown) {
      const latest = snapshot;
      emit({
        ...withProgress(latest, previous),
        banner:
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Could not save that change.",
        bannerStatus: statusOf(error),
      });
    }
  }

  async function attachProof(id: string, file: File): Promise<void> {
    let extracted: { filename: string; text: string };
    try {
      extracted = await deps.extractDocument(file);
      await deps.addMilestoneDocument(id, {
        filename: extracted.filename,
        text: extracted.text,
      });
    } catch (error: unknown) {
      emit({
        ...snapshot,
        banner:
          error instanceof Error && error.message.length > 0
            ? error.message
            : "Could not attach that proof.",
        bannerStatus: statusOf(error),
      });
      return;
    }
    // Chip refresh, best-effort: the proof is stored even if this fails.
    try {
      const { documents } = await deps.listMilestoneDocuments(id);
      const latest = snapshot;
      emit({
        ...latest,
        milestones: latest.milestones.map((row) =>
          row.id === id
            ? { ...row, documents: documents.map(({ id: docId, filename }) => ({ id: docId, filename })) }
            : row,
        ),
        banner: null,
        bannerStatus: null,
      });
    } catch {
      emit({ ...snapshot, banner: null, bannerStatus: null });
    }
  }

  return {
    getSnapshot: () => snapshot,
    load,
    toggleDone,
    attachProof,
  };
}

export interface MilestoneListProps {
  dayISO: string;
  userId: string;
}

/**
 * Worker codes are diagnostics, not copy. Known failure shapes get a sentence
 * the reader can act on; anything else passes through untouched.
 */
export function friendlyDailyError(message: string): string {
  const raw = message.toLowerCase();
  if (raw.includes("milestone_generation_failed")) {
    return "The assistant couldn’t build a list for this day. Your tasks and routine are untouched — try again later, or shape the day yourself.";
  }
  if (raw.includes("rate") || raw.includes("limit") || raw.includes("429")) {
    return "The assistant is busy right now. Give it a minute, then try again.";
  }
  if (raw.includes("network") || raw.includes("fetch")) {
    return "Couldn't reach the server. Check your connection and try again.";
  }
  return message;
}

export default function MilestoneList({
  dayISO,
  userId,
}: MilestoneListProps): React.ReactElement {
  const [snapshot, setSnapshot] = useState<DailyScreenSnapshot>(() =>
    initialSnapshot(dayISO),
  );
  const [controller] = useState<DailyScreenController>(() =>
    createDailyScreenController({
      userId,
      listMilestones: defaultListMilestones,
      generateMilestones: defaultGenerateMilestones,
      setMilestoneDone: defaultSetMilestoneDone,
      addMilestoneDocument: defaultAddMilestoneDocument,
      listMilestoneDocuments: defaultListMilestoneDocuments,
      extractDocument: defaultExtractDocument,
      notify: (next) => setSnapshot(next),
    }),
  );

  useEffect(() => {
    void controller.load(dayISO);
    // `controller` is session-stable (module guard namespaces the user);
    // remounts (page `key`) pick up a new user, not this effect.
  }, [controller, dayISO]);

  const percent =
    snapshot.totalCount === 0
      ? 0
      : Math.round((snapshot.doneCount / snapshot.totalCount) * 100);
  const isToday = dayISO === realTodayISO();
  const loading = snapshot.status === "loading" || snapshot.generating;

  return (
    <div className="daily-body">
      <section className="daily-panel" aria-labelledby="daily-panel-title">
        <header className="daily-panel-head">
          <div>
            <h3 id="daily-panel-title">Milestones</h3>
            <p>Built by the assistant from your tasks, documents and routine.</p>
          </div>
          {snapshot.status === "ready" && snapshot.totalCount > 0 ? (
            <span className="daily-panel-count">
              {snapshot.doneCount}/{snapshot.totalCount}
            </span>
          ) : null}
        </header>

        {snapshot.status === "ready" && snapshot.totalCount > 0 ? (
          <div
            className="daily-progress"
            role="group"
            aria-label={`${snapshot.doneCount} of ${snapshot.totalCount} milestones done`}
          >
            <div className="daily-progress-line">
              <b>
                {snapshot.doneCount} of {snapshot.totalCount} done
              </b>
              <span>{percent}%</span>
            </div>
            <div className="daily-bar">
              <i style={{ width: `${percent}%` }}></i>
            </div>
          </div>
        ) : null}

        {snapshot.banner !== null && snapshot.status === "ready" ? (
          <div role="alert" className="daily-alert">
            <span>{friendlyDailyError(snapshot.banner)}</span>
          </div>
        ) : null}

        {loading ? (
          <div className="daily-loading">
            <p className="daily-loading-line">
              {snapshot.generating
                ? "Building today's milestones…"
                : "Loading milestones…"}
            </p>
            <div className="daily-skel" aria-hidden="true">
              <span style={{ width: "68%" }}></span>
              <span style={{ width: "44%" }}></span>
              <span style={{ width: "58%" }}></span>
            </div>
          </div>
        ) : null}

        {snapshot.status === "empty" && !snapshot.generating ? (
          snapshot.banner !== null ? (
            <div className="daily-empty daily-empty-error">
              <span className="daily-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7.5v5.5M12 16.5h.01" />
                </svg>
              </span>
              <h3>Couldn’t build today’s list</h3>
              <p>{friendlyDailyError(snapshot.banner)}</p>
              <Link className="btn primary" href="/routine">
                Open the board
              </Link>
            </div>
          ) : (
            <div className="daily-empty">
              <span className="daily-empty-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4.5" width="18" height="16" rx="3" />
                  <path d="M8 2.5v4M16 2.5v4M3 10h18" />
                  <path d="m8.5 15 2.5 2.5 4.5-4.5" />
                </svg>
              </span>
              <h3>
                {isToday ? "Nothing on today’s list yet" : "No milestones for this day"}
              </h3>
              <p>
                {isToday
                  ? "The assistant builds this list once a day from your tasks, routines and documents. Add what you’re working on and it can plan around it."
                  : "The assistant only builds a list for today. Pick today to see the plan it made for the day."}
              </p>
              {isToday ? (
                <Link className="btn primary" href="/routine">
                  Open the board
                </Link>
              ) : null}
            </div>
          )
        ) : null}

        {snapshot.status === "error" ? (
          <div className="daily-empty daily-empty-error">
            <span className="daily-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.5h.01" />
              </svg>
            </span>
            <h3>Couldn’t load milestones</h3>
            <p>{snapshot.banner !== null ? friendlyDailyError(snapshot.banner) : "The list didn’t arrive. Try again."}</p>
            <button
              className="btn primary"
              type="button"
              onClick={() => void controller.load(dayISO)}
            >
              Try again
            </button>
          </div>
        ) : null}

        {snapshot.status === "ready" && snapshot.totalCount > 0 ? (
          <div className="daily-rows">
            {snapshot.milestones.map((milestone) => (
              <MilestoneRow
                key={milestone.id}
                milestone={milestone}
                onToggle={(id) => void controller.toggleDone(id)}
              />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
