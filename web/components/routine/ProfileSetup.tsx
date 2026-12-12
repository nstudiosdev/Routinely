// Profile setup: age + chronotype preset. Shown once for a new user (before
// the week grid) and again from Account for edits.
//
// The presets themselves live in `lib/chronotype.ts`; this component only
// collects the two inputs, previews the derived windows, and writes them to
// `PUT /api/settings` (which also sets the available-hours window the worker
// and validator already read).

"use client";

import { useEffect, useMemo, useState } from "react";
import { getSettings, putSettings } from "../../lib/api-settings.ts";
import {
  CHRONOTYPE_BLURBS,
  CHRONOTYPE_LABELS,
  deriveCustom,
  derivePreset,
  formatClock,
  formatHours,
  planToSettings,
  type Chronotype,
  type RhythmPlan,
} from "../../lib/chronotype.ts";

export interface ProfileSetupProps {
  /** Called after a successful save (the first-run gate hides the panel). */
  onSaved?: () => void;
  title?: string;
  /** Hide the intro sentence (Account already has its own copy). */
  compact?: boolean;
}

const CHRONOTYPES: Chronotype[] = ["early_bird", "night_owl", "custom"];

function PlanPreview({ plan }: { plan: RhythmPlan }): React.ReactElement {
  return (
    <div className="plan" aria-label="Derived windows">
      <div>
        <span className="k">Sleep need</span>
        <span className="v">{formatHours(plan.sleepNeed)}</span>
      </div>
      <div>
        <span className="k">Wake</span>
        <span className="v">{formatClock(plan.wake)}</span>
      </div>
      <div>
        <span className="k">Sleep</span>
        <span className="v">{formatClock(plan.bed)}</span>
      </div>
      <div>
        <span className="k">Peak focus</span>
        <span className="v">
          {formatClock(plan.peakStart)} to {formatClock(plan.peakEnd)}
        </span>
      </div>
      <div>
        <span className="k">Schedulable</span>
        <span className="v">
          {formatClock(plan.availableStart)} to {formatClock(plan.availableEnd)}
        </span>
      </div>
      <div>
        <span className="k">Caffeine</span>
        <span className="v">
          {plan.caffeineCutoff === null
            ? "Avoid under 18"
            : `Last ${formatClock(plan.caffeineCutoff)}`}
        </span>
      </div>
      <div>
        <span className="k">Wind down</span>
        <span className="v">{formatClock(plan.windDownStart)}</span>
      </div>
      {plan.napStart !== null ? (
        <div>
          <span className="k">Optional nap</span>
          <span className="v">
            {formatClock(plan.napStart)} to {formatClock(plan.napEnd ?? plan.napStart + 20)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

export default function ProfileSetup({
  onSaved,
  title = "Your rhythm",
  compact = false,
}: ProfileSetupProps): React.ReactElement {
  const [chronotype, setChronotype] = useState<Chronotype | null>(null);
  const [age, setAge] = useState("");
  const [sleepStart, setSleepStart] = useState("23:00");
  const [sleepEnd, setSleepEnd] = useState("07:00");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    getSettings()
      .then(({ settings }) => {
        if (!alive) return;
        if (settings.chronotype) setChronotype(settings.chronotype);
        if (typeof settings.age === "number") setAge(String(settings.age));
        if (settings.sleepStart) setSleepStart(settings.sleepStart);
        if (settings.sleepEnd) setSleepEnd(settings.sleepEnd);
      })
      .catch(() => {
        // A failed prefill still leaves a usable form.
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const ageNumber = age.trim() === "" ? null : Number(age);
  const ageValid =
    ageNumber !== null &&
    Number.isInteger(ageNumber) &&
    ageNumber >= 13 &&
    ageNumber <= 100;

  const plan = useMemo<RhythmPlan | null>(() => {
    if (chronotype === null) return null;
    if (chronotype === "custom") return deriveCustom(sleepStart, sleepEnd, ageNumber);
    return derivePreset(chronotype, ageNumber);
  }, [chronotype, sleepStart, sleepEnd, ageNumber]);

  const canSave = plan !== null && ageValid && !saving;

  async function onSave(): Promise<void> {
    if (plan === null || ageNumber === null) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await putSettings(planToSettings(chronotype as Chronotype, ageNumber, plan));
      setSaved(true);
      onSaved?.();
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="panel">
        <h3>{title}</h3>
        <div className="setup">
          <p className="note">Loading profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="panel">
      <h3>{title}</h3>
      {compact ? null : (
        <div className="sub">
          Age sets how much sleep you need and how early your body clock runs.
          The routine never schedules over sleep.
        </div>
      )}
      <div className="setup">
        <div className="field">
          <label htmlFor="rhythm-age">Age</label>
          <input
            id="rhythm-age"
            type="number"
            min={13}
            max={100}
            inputMode="numeric"
            placeholder="e.g. 28"
            value={age}
            disabled={saving}
            onChange={(event) => {
              setAge(event.target.value);
              setSaved(false);
            }}
          />
          {age.trim() !== "" && !ageValid ? (
            <span className="note">Enter an age between 13 and 100.</span>
          ) : null}
        </div>

        <fieldset className="choice-set">
          <legend>Chronotype</legend>
          <div className="choices">
            {CHRONOTYPES.map((option) => (
              <button
                key={option}
                type="button"
                className="choice"
                aria-pressed={chronotype === option}
                disabled={saving}
                onClick={() => {
                  setChronotype(option);
                  setSaved(false);
                }}
              >
                <b>{CHRONOTYPE_LABELS[option]}</b>
                <span>{CHRONOTYPE_BLURBS[option]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {chronotype === "custom" ? (
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div className="field" style={{ flex: "1 1 120px" }}>
              <label htmlFor="rhythm-sleep-start">Bedtime</label>
              <input
                id="rhythm-sleep-start"
                type="text"
                inputMode="numeric"
                placeholder="23:00"
                value={sleepStart}
                disabled={saving}
                onChange={(event) => {
                  setSleepStart(event.target.value);
                  setSaved(false);
                }}
              />
            </div>
            <div className="field" style={{ flex: "1 1 120px" }}>
              <label htmlFor="rhythm-sleep-end">Wake</label>
              <input
                id="rhythm-sleep-end"
                type="text"
                inputMode="numeric"
                placeholder="07:00"
                value={sleepEnd}
                disabled={saving}
                onChange={(event) => {
                  setSleepEnd(event.target.value);
                  setSaved(false);
                }}
              />
            </div>
          </div>
        ) : null}

        {plan !== null ? <PlanPreview plan={plan} /> : null}
        {chronotype === "custom" && plan === null ? (
          <p className="note">Use HH:MM times, and keep bedtime different from wake.</p>
        ) : null}

        {error !== null ? (
          <p role="alert" className="add-err">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p className="note" role="status">
            Profile saved. Regenerate the routine to apply the new windows.
          </p>
        ) : null}

        <div>
          <button
            className="btn primary"
            type="button"
            disabled={!canSave}
            onClick={() => void onSave()}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
