// Off-timing edit dialog — markup/classes copied from the approved mockup's
// `#editModal` (dialog-head, fields, `.add-err`, Cancel/Save) and the
// off-timings view's `.daypick` repeat row (see `DayChips.tsx`). The field set
// mirrors the worker's `createBodySchema` (`worker/src/routes/offtimes.ts`):
// title, strict `HH:MM` start, integer duration ≥ 1, optional buffers, and the
// day chips that `lib/rrule.ts` compiles into the weekly `recurRule`.
//
// The submit contract lives in exported pure helpers so it is testable
// headlessly (no DOM renderer installed — the tasks-dialog precedent):
// `validateOfftimeFields`, `buildCreateOfftimeInput`,
// `buildUpdateOfftimePatch`, plus the `submitOfftimeDialog` orchestrator
// (validate → create/update; worker rejections propagate so the dialog can
// render them inline).

"use client";

import { useRef, useState } from "react";
import { useDialog } from "../../lib/use-dialog.ts";
import {
  createOfftime as defaultCreateOfftime,
  updateOfftime as defaultUpdateOfftime,
  type CreateOfftimeInput,
  type Offtime,
  type UpdateOfftimePatch,
} from "../../lib/api-offtimes.ts";
import { buildRecurRule, daysFromRecurRule } from "../../lib/rrule.ts";
import { COMMITMENT_TITLE_MAX, HHMM_MAX } from "../../lib/limits.ts";
import DayChips from "./DayChips.tsx";

export interface OfftimeDialogFields {
  title: string;
  /** Raw start text — must be strict zero-padded "HH:MM". */
  startTime: string;
  /** Raw duration text — integer minutes ≥ 1. */
  durationMinutes: string;
  /** Raw buffer texts — empty (no buffer) or an integer ≥ 0. */
  bufferBeforeMinutes: string;
  bufferAfterMinutes: string;
  /** Selected days, 0 = Sunday … 6 = Saturday; 1–7 required. */
  days: number[];
}

export const OFFTIME_TITLE_REQUIRED_ERROR = "Enter a title.";
export const OFFTIME_DAYS_REQUIRED_ERROR = "Pick at least one day.";
export const OFFTIME_STARTTIME_ERROR =
  'Start time must be "HH:MM" (e.g. "09:00").';
export const OFFTIME_DURATION_ERROR = "Duration must be at least 1 minute.";
export const OFFTIME_DURATION_MAX_ERROR = "Duration must be 1440 minutes or less.";
export const OFFTIME_BUFFER_ERROR = "Buffers must be 0 minutes or more.";
export const OFFTIME_BUFFER_MAX_ERROR = "Buffers must be 1440 minutes or less.";

const HHMM_PATTERN = /^\d{2}:\d{2}$/;
const MAX_MINUTES = 1440;

export function isStrictHHMM(value: string): boolean {
  if (!HHMM_PATTERN.test(value)) return false;
  const hours = Number(value.slice(0, 2));
  const minutes = Number(value.slice(3, 5));
  return hours <= 23 && minutes <= 59;
}

function parseNonNegativeInt(raw: string): number | null {
  if (!/^\d+$/.test(raw.trim())) return null;
  return Number.parseInt(raw.trim(), 10);
}

export function validateOfftimeFields(fields: OfftimeDialogFields): string | null {
  if (fields.title.trim().length === 0) return OFFTIME_TITLE_REQUIRED_ERROR;
  if (!isStrictHHMM(fields.startTime.trim())) return OFFTIME_STARTTIME_ERROR;
  const duration = parseNonNegativeInt(fields.durationMinutes);
  if (duration === null || duration < 1) return OFFTIME_DURATION_ERROR;
  if (duration > MAX_MINUTES) return OFFTIME_DURATION_MAX_ERROR;
  for (const raw of [fields.bufferBeforeMinutes, fields.bufferAfterMinutes]) {
    if (raw.trim() === "") continue;
    const buffer = parseNonNegativeInt(raw);
    if (buffer === null) return OFFTIME_BUFFER_ERROR;
    if (buffer > MAX_MINUTES) return OFFTIME_BUFFER_MAX_ERROR;
  }
  if (buildRecurRule(fields.days) === null) return OFFTIME_DAYS_REQUIRED_ERROR;
  return null;
}

/** Create body: dialog fields → the worker's exact POST shape. */
export function buildCreateOfftimeInput(
  fields: OfftimeDialogFields,
): CreateOfftimeInput {
  const recurRule = buildRecurRule(fields.days);
  if (recurRule === null) throw new Error(OFFTIME_DAYS_REQUIRED_ERROR);
  const input: CreateOfftimeInput = {
    title: fields.title.trim(),
    recurRule,
    startTime: fields.startTime.trim(),
    durationMinutes: Number.parseInt(fields.durationMinutes.trim(), 10),
  };
  const before = fields.bufferBeforeMinutes.trim();
  if (before !== "") input.bufferBeforeMinutes = Number.parseInt(before, 10);
  const after = fields.bufferAfterMinutes.trim();
  if (after !== "") input.bufferAfterMinutes = Number.parseInt(after, 10);
  return input;
}

/** Edit patch: only the fields that differ from the stored frame. */
export function buildUpdateOfftimePatch(
  original: Offtime,
  fields: OfftimeDialogFields,
): UpdateOfftimePatch {
  const patch: UpdateOfftimePatch = {};
  const title = fields.title.trim();
  if (title !== original.title) patch.title = title;
  const startTime = fields.startTime.trim();
  if (startTime !== original.startTime) patch.startTime = startTime;
  const durationMinutes = Number.parseInt(fields.durationMinutes.trim(), 10);
  if (durationMinutes !== original.durationMinutes) {
    patch.durationMinutes = durationMinutes;
  }
  const beforeRaw = fields.bufferBeforeMinutes.trim();
  const before = beforeRaw === "" ? 0 : Number.parseInt(beforeRaw, 10);
  if (before !== original.bufferBeforeMinutes) patch.bufferBeforeMinutes = before;
  const afterRaw = fields.bufferAfterMinutes.trim();
  const after = afterRaw === "" ? 0 : Number.parseInt(afterRaw, 10);
  if (after !== original.bufferAfterMinutes) patch.bufferAfterMinutes = after;
  const recurRule = buildRecurRule(fields.days);
  if (recurRule === null) throw new Error(OFFTIME_DAYS_REQUIRED_ERROR);
  if (recurRule !== original.recurRule) patch.recurRule = recurRule;
  return patch;
}

export interface OfftimeDialogSubmitDeps {
  createOfftime: (input: CreateOfftimeInput) => Promise<{ fixedEvent: Offtime }>;
  updateOfftime: (
    id: string,
    patch: UpdateOfftimePatch,
  ) => Promise<{ fixedEvent: Offtime }>;
}

const REAL_DEPS: OfftimeDialogSubmitDeps = {
  createOfftime: defaultCreateOfftime,
  updateOfftime: defaultUpdateOfftime,
};

export type OfftimeDialogMode =
  | { kind: "create" }
  | { kind: "edit"; offtime: Offtime };

export async function submitOfftimeDialog(args: {
  mode: OfftimeDialogMode;
  fields: OfftimeDialogFields;
  deps?: OfftimeDialogSubmitDeps;
}): Promise<{ offtime: Offtime }> {
  const deps = args.deps ?? REAL_DEPS;
  const error = validateOfftimeFields(args.fields);
  if (error) throw new Error(error);
  // Worker rejections (e.g. a 422 naming no day) propagate untouched so the
  // dialog renders the worker's message inline.
  if (args.mode.kind === "create") {
    const { fixedEvent } = await deps.createOfftime(
      buildCreateOfftimeInput(args.fields),
    );
    return { offtime: fixedEvent };
  }
  const { fixedEvent } = await deps.updateOfftime(
    args.mode.offtime.id,
    buildUpdateOfftimePatch(args.mode.offtime, args.fields),
  );
  return { offtime: fixedEvent };
}

export interface OfTimeDialogProps {
  mode: OfftimeDialogMode;
  onClose: () => void;
  onSaved: (offtime: Offtime) => void;
}

function fieldsFor(mode: OfftimeDialogMode): OfftimeDialogFields {
  if (mode.kind === "edit") {
    const offtime = mode.offtime;
    return {
      title: offtime.title,
      startTime: offtime.startTime,
      durationMinutes: String(offtime.durationMinutes),
      bufferBeforeMinutes:
        offtime.bufferBeforeMinutes > 0 ? String(offtime.bufferBeforeMinutes) : "",
      bufferAfterMinutes:
        offtime.bufferAfterMinutes > 0 ? String(offtime.bufferAfterMinutes) : "",
      days: daysFromRecurRule(offtime.recurRule),
    };
  }
  return {
    title: "",
    startTime: "",
    durationMinutes: "60",
    bufferBeforeMinutes: "",
    bufferAfterMinutes: "",
    days: [],
  };
}

export default function OfTimeDialog({
  mode,
  onClose,
  onSaved,
}: OfTimeDialogProps): React.ReactElement {
  const [fields, setFields] = useState<OfftimeDialogFields>(() => fieldsFor(mode));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialog(dialogRef, () => {
    if (!saving) onClose();
  });

  const editingTitle = mode.kind === "edit" ? "Edit commitment" : "Add commitment";

  function toggleDay(day: number): void {
    setFields((previous) => ({
      ...previous,
      days: previous.days.includes(day)
        ? previous.days.filter((selected) => selected !== day)
        : [...previous.days, day],
    }));
  }

  async function onSave(): Promise<void> {
    const validationError = validateOfftimeFields(fields);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const { offtime } = await submitOfftimeDialog({ mode, fields });
      onSaved(offtime);
    } catch (unknown) {
      // Validation and worker rejections alike render inline (`.add-err`).
      setError(unknown instanceof Error ? unknown.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal">
      <div className="scrim" onClick={onClose}></div>
      <div
        ref={dialogRef}
        className="dialog commit-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={editingTitle}
      >
        <div className="dialog-head">
          <h3>{editingTitle}</h3>
        </div>
        <div className="fields commit-form">
          <div className="field">
            <label htmlFor="oTitle">Label</label>
            <input
              id="oTitle"
              type="text"
              placeholder="e.g. Choir practice"
              maxLength={COMMITMENT_TITLE_MAX}
              value={fields.title}
              onChange={(event) =>
                setFields((previous) => ({ ...previous, title: event.target.value }))
              }
            />
          </div>
          <div className="field-pair">
            <div className="field">
              <label htmlFor="oStart">Starts</label>
              <input
                id="oStart"
                type="text"
                inputMode="numeric"
                placeholder="17:00"
                maxLength={HHMM_MAX}
                aria-describedby="oStartHint"
                value={fields.startTime}
                onChange={(event) =>
                  setFields((previous) => ({
                    ...previous,
                    startTime: event.target.value,
                  }))
                }
              />
              <span className="field-hint" id="oStartHint">
                24-hour time, e.g. 17:00.
              </span>
            </div>
            <div className="field">
              <label htmlFor="oDuration">Duration</label>
              <div className="input-unit">
                <input
                  id="oDuration"
                  type="number"
                  min={1}
                  max={1440}
                  step={1}
                  aria-describedby="oDurationHint"
                  value={fields.durationMinutes}
                  onChange={(event) =>
                    setFields((previous) => ({
                      ...previous,
                      durationMinutes: event.target.value,
                    }))
                  }
                />
                <span aria-hidden="true">min</span>
              </div>
              <span className="field-hint" id="oDurationHint">
                How long the block lasts.
              </span>
            </div>
          </div>
          <div className="field-pair">
            <div className="field">
              <label htmlFor="oBefore">Buffer before</label>
              <div className="input-unit">
                <input
                  id="oBefore"
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  placeholder="0"
                  value={fields.bufferBeforeMinutes}
                  onChange={(event) =>
                    setFields((previous) => ({
                      ...previous,
                      bufferBeforeMinutes: event.target.value,
                    }))
                  }
                />
                <span aria-hidden="true">min</span>
              </div>
              <span className="field-hint">Optional breathing room.</span>
            </div>
            <div className="field">
              <label htmlFor="oAfter">Buffer after</label>
              <div className="input-unit">
                <input
                  id="oAfter"
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  placeholder="0"
                  value={fields.bufferAfterMinutes}
                  onChange={(event) =>
                    setFields((previous) => ({
                      ...previous,
                      bufferAfterMinutes: event.target.value,
                    }))
                  }
                />
                <span aria-hidden="true">min</span>
              </div>
              <span className="field-hint">Optional breathing room.</span>
            </div>
          </div>
          <div className="field">
            <label>Repeat on</label>
            <DayChips selected={fields.days} onToggle={toggleDay} />
            <span className="field-hint">
              Repeats every week on the days you pick.
            </span>
          </div>
          {error ? <div className="add-err">{error}</div> : null}
        </div>
        <div className="modal-actions">
          <button className="btn ghost" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            type="button"
            disabled={saving}
            onClick={() => void onSave()}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
