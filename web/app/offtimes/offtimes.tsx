// Commitments screen: recurring commitments the routine must never schedule
// over. Fixed blocks are listed chronologically by start time, with the weekly
// load they claim. Create/edit ride `OfTimeDialog`, remove confirms inline then
// calls `deleteOfftime` with the animated removal.

"use client";

import { useEffect, useRef, useState } from "react";
import {
  deleteOfftime,
  listOfftimes,
  type Offtime,
} from "../../lib/api-offtimes.ts";
import { useDialog } from "../../lib/use-dialog.ts";
import { daysFromRecurRule } from "../../lib/rrule.ts";
import OfTimeList, {
  animateRemoveFrame,
} from "../../components/offtimes/OfTimeList.tsx";
import OfTimeDialog, {
  type OfftimeDialogMode,
} from "../../components/offtimes/OfTimeDialog.tsx";
import { useRoutineRefresh } from "../../components/routine/RefreshProvider.tsx";

/** Weekly minutes the list claims, buffers included. */
export function weeklyMinutes(offtimes: Offtime[]): number {
  return offtimes.reduce((total, offtime) => {
    const days = daysFromRecurRule(offtime.recurRule).length;
    const perDay =
      offtime.durationMinutes +
      offtime.bufferBeforeMinutes +
      offtime.bufferAfterMinutes;
    return total + perDay * days;
  }, 0);
}

export function formatMinutes(minutes: number): string {
  if (minutes <= 0) return "0 min";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function byStartTime(a: Offtime, b: Offtime): number {
  return a.startTime.localeCompare(b.startTime);
}

export default function OffTimesPage(): React.ReactElement {
  const { refresh } = useRoutineRefresh();
  const [offtimes, setOfftimes] = useState<Offtime[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OfftimeDialogMode | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Offtime | null>(null);
  const confirmRef = useRef<HTMLDivElement | null>(null);
  useDialog(confirmRef, () => setConfirmTarget(null), confirmTarget !== null);

  // Initial load runs once on mount; every setState below lands after an
  // await (subscription-style), never synchronously in the effect body.
  useEffect(() => {
    let active = true;
    async function load(): Promise<void> {
      try {
        const { fixedEvents } = await listOfftimes();
        if (!active) return;
        setOfftimes(fixedEvents);
      } catch (unknown) {
        if (!active) return;
        setError(
          unknown instanceof Error ? unknown.message : "Could not load commitments.",
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function onSaved(offtime: Offtime): void {
    setDialog(null);
    setOfftimes((previous) =>
      previous.some((existing) => existing.id === offtime.id)
        ? previous.map((existing) =>
            existing.id === offtime.id ? offtime : existing,
          )
        : [offtime, ...previous],
    );
    // The week grid draws these frames as bands — keep it in sync without a reload.
    refresh();
  }

  async function confirmRemove(offtime: Offtime): Promise<void> {
    setConfirmTarget(null);
    try {
      await deleteOfftime(offtime.id);
    } catch (unknown) {
      setError(
        unknown instanceof Error ? unknown.message : "Could not remove the commitment.",
      );
      return;
    }
    animateRemoveFrame(offtime.id, () =>
      setOfftimes((previous) =>
        previous.filter((existing) => existing.id !== offtime.id),
      ),
    );
    refresh();
  }

  const ordered = [...offtimes].sort(byStartTime);
  const minutesPerWeek = weeklyMinutes(ordered);
  const countLabel =
    ordered.length === 1 ? "1 commitment" : `${ordered.length} commitments`;

  return (
    <div className="view commit-view">
      <header className="commit-head">
        <div className="commit-intro">
          <p className="commit-lead">
            Classes, shifts, commutes, dinner — the blocks the routine plans
            around.
          </p>
          <p className="commit-meta">
            {loading ? (
              "Loading commitments…"
            ) : error !== null && ordered.length === 0 ? (
              "Couldn't load the list."
            ) : ordered.length === 0 ? (
              "No commitments yet — the routine treats every hour as free."
            ) : (
              <>
                <b>{countLabel}</b> · <b>{formatMinutes(minutesPerWeek)}</b> a week
              </>
            )}
          </p>
        </div>
        <button
          className="btn primary commit-add"
          type="button"
          onClick={() => setDialog({ kind: "create" })}
        >
          Add commitment
        </button>
      </header>

      {error !== null ? (
        <div role="alert" className="commit-alert">
          {error}
        </div>
      ) : null}

      <section className="commit-panel" aria-labelledby="commit-list-title">
        <div className="commit-panel-head">
          <h2 id="commit-list-title">Weekly commitments</h2>
          <span>Fixed bands on the board</span>
        </div>
        {loading ? (
          <div className="commit-loading" aria-busy="true">
            <div className="daily-skel" aria-hidden="true">
              <span style={{ width: "52%" }}></span>
              <span style={{ width: "38%" }}></span>
              <span style={{ width: "46%" }}></span>
            </div>
          </div>
        ) : error !== null && ordered.length === 0 ? (
          <div className="commit-empty commit-empty-error">
            <span className="commit-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7.5v5.5M12 16.5h.01" />
              </svg>
            </span>
            <h3>Couldn’t load commitments</h3>
            <p>{error}</p>
          </div>
        ) : (
          <OfTimeList
            offtimes={ordered}
            onAdd={() => setDialog({ kind: "create" })}
            onEdit={(offtime) => setDialog({ kind: "edit", offtime })}
            onRemove={(offtime) => setConfirmTarget(offtime)}
          />
        )}
      </section>

      {dialog ? (
        <OfTimeDialog
          key={dialog.kind === "edit" ? dialog.offtime.id : "create"}
          mode={dialog}
          onClose={() => setDialog(null)}
          onSaved={onSaved}
        />
      ) : null}

      {confirmTarget ? (
        <div className="modal">
          <div className="scrim" onClick={() => setConfirmTarget(null)}></div>
          <div
            ref={confirmRef}
            className="dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Remove commitment"
          >
            <div className="dialog-head">
              <h3>Remove commitment?</h3>
            </div>
            <p className="note" style={{ marginTop: 0 }}>
              “{confirmTarget.title}” leaves the list and the routine may
              schedule over that time again. This cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                className="btn ghost"
                type="button"
                onClick={() => setConfirmTarget(null)}
              >
                Cancel
              </button>
              <button
                className="btn primary"
                type="button"
                onClick={() => void confirmRemove(confirmTarget)}
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
