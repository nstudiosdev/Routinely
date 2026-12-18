// Profile setup: age + chronotype preset. Shown once for a new user (before
// the week grid) and again from Account for edits.
//
// The presets themselves live in `lib/chronotype.ts`; this component only
// collects the two inputs, previews the derived windows, and writes them to
// `PUT /api/settings` (which also sets the available-hours window the worker
// and validator already read).
//
// Custom is a flexible day-and-night schedule: no fixed wake, bed or peak is
// written, so the worker stops assuming a rhythm.

"use client";

import { useEffect, useMemo, useState } from "react";
import { getSettings, putSettings } from "../../lib/api-settings.ts";
import { applyWindow } from "../../lib/api-routine.ts";
import {
  CHRONOTYPE_BLURBS,
  CHRONOTYPE_LABELS,
  deriveFlexible,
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

function previewRows(plan: RhythmPlan, age: number | null): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    [
      "Sleep need",
      plan.flexible ? `${formatHours(plan.sleepNeed)} per 24 h` : formatHours(plan.sleepNeed),
    ],
  ];

  if (plan.flexible) {
    rows.push(["Schedule", "Day and night"]);
    rows.push(["Peak focus", "Late morning and early evening"]);
  } else {
    rows.push(["Wake", formatClock(plan.wake)]);
    rows.push(["Sleep", formatClock(plan.bed)]);
    rows.push([
      "Peak focus",
      `${formatClock(plan.peakStart)} to ${formatClock(plan.peakEnd)}`,
    ]);
  }

  rows.push([
    "Schedulable",
    plan.flexible
      ? "All day"
      : `${formatClock(plan.availableStart)} to ${formatClock(plan.availableEnd)}`,
  ]);

  const caffeine = plan.flexible
    ? age !== null && age < 18
      ? "Avoid under 18"
      : "No fixed cutoff"
    : plan.caffeineCutoff === null
      ? "Avoid under 18"
      : `Last ${formatClock(plan.caffeineCutoff)}`;
  rows.push(["Caffeine", caffeine]);

  rows.push([
    "Wind down",
    plan.windDownStart === null ? "No fixed time" : formatClock(plan.windDownStart),
  ]);

  if (plan.napStart !== null) {
    rows.push([
      "Optional nap",
      `${formatClock(plan.napStart)} to ${formatClock(plan.napEnd ?? plan.napStart + 20)}`,
    ]);
  }

  return rows;
}

function PlanPreview({
  plan,
  age,
}: {
  plan: RhythmPlan;
  age: number | null;
}): React.ReactElement {
  return (
    <div className="rhythm-plan" aria-label="Derived windows">
      {previewRows(plan, age).map(([label, value]) => (
        <div className="rhythm-plan-row" key={label}>
          <span className="k">{label}</span>
          <span className="v">{value}</span>
        </div>
      ))}
    </div>
  );
}

function ChronotypeIcon({ option }: { option: Chronotype }): React.ReactElement {
  if (option === "early_bird") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 4v3M4.9 9.9 7 12M19.1 9.9 17 12M2 18h20M5 18a7 7 0 0 1 14 0" />
      </svg>
    );
  }
  if (option === "night_owl") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 7h8M16 7h4M4 17h3M11 17h9" />
      <circle cx="14" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

export default function ProfileSetup({
  onSaved,
  title = "Your rhythm",
  compact = false,
}: ProfileSetupProps): React.ReactElement {
  const [chronotype, setChronotype] = useState<Chronotype | null>(null);
  const [age, setAge] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getSettings()
      .then(({ settings }) => {
        if (!alive) return;
        if (settings.chronotype) setChronotype(settings.chronotype);
        if (typeof settings.age === "number") setAge(String(settings.age));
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
    if (chronotype === "custom") return deriveFlexible(ageNumber);
    return derivePreset(chronotype, ageNumber);
  }, [chronotype, ageNumber]);

  const canSave = plan !== null && ageValid && !saving;

  async function onSave(): Promise<void> {
    if (plan === null || ageNumber === null) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await putSettings(planToSettings(chronotype as Chronotype, ageNumber, plan));

      // Apply the new window to the board immediately. This is deterministic
      // (no model call) and keeps the board honest even when the save happens
      // on the Account screen.
      let message = "Profile saved.";
      try {
        const result = await applyWindow();
        const changed = `${result.moved} block${result.moved === 1 ? "" : "s"}`;
        if (!result.applied) {
          message = "Profile saved. Generate a routine to use it.";
        } else if (result.unplaced > 0) {
          message = `Profile saved. Moved ${changed}; ${result.unplaced} could not fit. Regenerate the routine.`;
        } else if (result.moved > 0) {
          message = `Profile saved. Moved ${changed} to fit the new windows.`;
        } else {
          message = "Profile saved. The current routine already fits.";
        }
      } catch {
        message =
          "Profile saved, but the current routine could not be adjusted. Regenerate it.";
      }

      setNotice(message);
      onSaved?.();
    } catch (unknown) {
      setError(unknown instanceof Error ? unknown.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  const intro = compact
    ? "Sleep, focus and free hours derived from your age and body clock."
    : "Age sets how much sleep you need and how early your body clock runs. The routine never schedules over sleep.";

  if (loading) {
    return (
      <section className={`panel rhythm-panel${compact ? " compact" : ""}`}>
        <header className="rhythm-head">
          <h3>{title}</h3>
          <p className="sub">{intro}</p>
        </header>
        <div className="rhythm-loading">
          <p className="note">Loading profile…</p>
          <div className="daily-skel" aria-hidden="true">
            <span style={{ width: "44%" }}></span>
            <span style={{ width: "66%" }}></span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={`panel rhythm-panel${compact ? " compact" : ""}`}>
      <header className="rhythm-head">
        <div>
          <h3>{title}</h3>
          <p className="sub">{intro}</p>
        </div>
      </header>

      <div className="rhythm-grid">
        <div className="rhythm-form">
          <div className="field rhythm-age">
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
                setNotice(null);
              }}
            />
            {age.trim() !== "" && !ageValid ? (
              <span className="note">Enter an age between 13 and 100.</span>
            ) : null}
          </div>

          <fieldset className="choice-set">
            <legend>Chronotype</legend>
            <div className="rhythm-choices">
              {CHRONOTYPES.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="rhythm-choice"
                  aria-pressed={chronotype === option}
                  disabled={saving}
                  onClick={() => {
                    setChronotype(option);
                    setNotice(null);
                  }}
                >
                  <span className="rhythm-choice-icon" aria-hidden="true">
                    <ChronotypeIcon option={option} />
                  </span>
                  <span className="rhythm-choice-text">
                    <b>{CHRONOTYPE_LABELS[option]}</b>
                    <span>{CHRONOTYPE_BLURBS[option]}</span>
                  </span>
                  <span className="rhythm-choice-mark" aria-hidden="true" />
                </button>
              ))}
            </div>
          </fieldset>

          {chronotype === "custom" ? (
            <p className="note rhythm-note">
              Flexible schedule: work can land anywhere on the 24-hour board,
              and no bedtime is assumed.
            </p>
          ) : null}
        </div>

        <aside className="rhythm-preview" aria-label="Derived windows">
          <div className="rhythm-preview-head">
            <h4>Derived windows</h4>
            {plan !== null && ageValid ? <span>Age {ageNumber}</span> : null}
          </div>
          {plan !== null ? (
            <PlanPreview plan={plan} age={ageNumber} />
          ) : (
            <p className="rhythm-empty">
              Pick a chronotype and your sleep, focus and schedulable windows
              appear here.
            </p>
          )}
        </aside>
      </div>

      <footer className="rhythm-foot">
        <div className="rhythm-foot-msg">
          {error !== null ? (
            <span role="alert" className="err">
              {error}
            </span>
          ) : notice !== null ? (
            <span role="status" className="ok">
              {notice}
            </span>
          ) : (
            <span>Saving re-fits your week to the new windows.</span>
          )}
        </div>
        <button
          className="btn primary"
          type="button"
          disabled={!canSave}
          onClick={() => void onSave()}
        >
          {saving ? "Saving…" : "Save profile"}
        </button>
      </footer>
    </section>
  );
}
