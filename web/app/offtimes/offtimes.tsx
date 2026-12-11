// Off-timings screen: recurring commitments the routine must never schedule
// over (mockup `#view-off`: page-head note, "Your time frames" panel of
// `.frame` rows, "Add time frame" via the dialog). Server-derived list via
// explicit refresh (plan convention); create/edit ride `OfTimeDialog`, remove
// confirms inline then calls `deleteOfftime` with the mockup's animated
// removal.
"use client";

import { useEffect, useState } from "react";
import {
  deleteOfftime,
  listOfftimes,
  type Offtime,
} from "../../lib/api-offtimes.ts";
import OfTimeList, {
  animateRemoveFrame,
} from "../../components/offtimes/OfTimeList.tsx";
import OfTimeDialog, {
  type OfftimeDialogMode,
} from "../../components/offtimes/OfTimeDialog.tsx";
import { useRoutineRefresh } from "../../components/routine/RefreshProvider.tsx";

export default function OffTimesPage(): React.ReactElement {
  const { refresh } = useRoutineRefresh();
  const [offtimes, setOfftimes] = useState<Offtime[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OfftimeDialogMode | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<Offtime | null>(null);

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
          unknown instanceof Error ? unknown.message : "Could not load off-timings.",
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
        unknown instanceof Error ? unknown.message : "Could not remove the frame.",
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

  return (
    <div className="view">
      <div className="page-head">
        <span style={{ fontSize: "13.5px", color: "var(--muted-fg)" }}>
          Recurring commitments the routine must never schedule over — add as
          many time frames as you need.
        </span>
      </div>
      {loading ? <p className="note">Loading off-timings…</p> : null}
      {error ? <div className="add-err">{error}</div> : null}
      {!loading ? (
        <div className="panel">
          <h3>Your time frames</h3>
          <div className="sub">
            Every frame below renders as an immovable band in the week grid.
          </div>
          <OfTimeList
            offtimes={offtimes}
            onEdit={(offtime) => setDialog({ kind: "edit", offtime })}
            onRemove={(offtime) => setConfirmTarget(offtime)}
          />
          <button
            className="btn primary"
            type="button"
            style={{ minWidth: "140px", marginTop: "12px" }}
            onClick={() => setDialog({ kind: "create" })}
          >
            Add time frame
          </button>
        </div>
      ) : null}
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
            className="dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Remove time frame"
          >
            <div className="dialog-head">
              <h3>Remove time frame?</h3>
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
