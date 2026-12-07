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

  function handleProofAttached(id: string): void {
    // The row's own ProofAttach already stored the proof; refresh the chips.
    void defaultListMilestoneDocuments(id).then(
      ({ documents }) => {
        setSnapshot((previous) => ({
          ...previous,
          milestones: previous.milestones.map((row) =>
            row.id === id
              ? {
                  ...row,
                  documents: documents.map((document) => ({
                    id: document.id,
                    filename: document.filename,
                  })),
                }
              : row,
          ),
        }));
      },
      () => {},
    );
  }

  const percent =
    snapshot.totalCount === 0
      ? 0
      : Math.round((snapshot.doneCount / snapshot.totalCount) * 100);

  return (
    <div className="day-body">
      <div className="day-prog">
        <span>
          {snapshot.doneCount} of {snapshot.totalCount} milestones
        </span>
        <div className="bar">
          <i style={{ width: `${percent}%` }}></i>
        </div>
      </div>
      {snapshot.banner ? (
        <div role="alert" className="add-err" style={{ margin: "12px 0" }}>
          {snapshot.banner}
        </div>
      ) : null}
      {snapshot.status === "loading" || snapshot.generating ? (
        <p className="note">Loading milestones…</p>
      ) : null}
      {snapshot.status === "empty" && !snapshot.generating ? (
        <p className="note">No milestones</p>
      ) : null}
      {snapshot.status === "error" ? (
        <button
          className="btn primary"
          type="button"
          onClick={() => void controller.load(dayISO)}
        >
          Retry
        </button>
      ) : null}
      {snapshot.status === "ready"
        ? snapshot.milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              onToggle={(id) => void controller.toggleDone(id)}
              onProofAttached={(id) => handleProofAttached(id)}
            />
          ))
        : null}
    </div>
  );
}
