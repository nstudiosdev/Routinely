// Interactive 12-hour clock panel for the quick-add Start time.
//
// One dial carries the whole flow: pick the hour, pick the minutes, pick
// AM/PM. The hour and minute handles can be hovered, clicked, dragged or
// stepped from the keyboard; hands rotate on an unwrapped angle so they never
// spin backwards across 12. A 12-hour field, quick picks, a live end-time
// preview and Clear / Done stay one keystroke away.

"use client";

import { useEffect, useRef, useState } from "react";

type DialMode = "hour" | "minute" | "period";
type RingMode = "hour" | "minute";

const DEFAULT_TIME = 9 * 60;
const CX = 100;
const CY = 100;

const HOUR_LABELS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const PRESETS: Array<{
  label: string;
  value: string;
  minutes: number;
  icon: "sunrise" | "sun" | "moon";
}> = [
  { label: "Morning", value: "9:00 AM", minutes: 9 * 60, icon: "sunrise" },
  { label: "Noon", value: "12:00 PM", minutes: 12 * 60, icon: "sun" },
  { label: "Evening", value: "6:00 PM", minutes: 18 * 60, icon: "moon" },
];

export function parseStartTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (match === null) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function formatTime(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(
    wrapped % 60,
  ).padStart(2, "0")}`;
}

/** "21:30" → "9:30 PM" (12-hour display; midnight is 12 AM, noon 12 PM). */
export function formatTime12(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  const hours24 = Math.floor(wrapped / 60);
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = wrapped % 60;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${hours24 >= 12 ? "PM" : "AM"}`;
}

/**
 * Rotate from `current` to the nearest angle equivalent to `target` (mod 360).
 * Keeps CSS rotation continuous so hands never unwind 350° across 12.
 */
function unwindAngle(current: number, target: number): number {
  let delta = (((target - current) % 360) + 540) % 360 - 180;
  if (delta === -180) delta = 180;
  return current + delta;
}

function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CX + Math.cos(rad) * radius, y: CY + Math.sin(rad) * radius };
}

/** Annular wedge between two clock angles (0° = 12 o'clock, clockwise). */
function ringSectorPath(
  startDeg: number,
  endDeg: number,
  innerR: number,
  outerR: number,
): string {
  const outerStart = polar(startDeg, outerR);
  const outerEnd = polar(endDeg, outerR);
  const innerEnd = polar(endDeg, innerR);
  const innerStart = polar(startDeg, innerR);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

/** Map a pointer angle to the total minutes it selects in the active ring. */
function valueFromAngle(
  degrees: number,
  mode: RingMode,
  currentMinutes: number,
): number {
  if (mode === "minute") {
    const hours = Math.floor(currentMinutes / 60);
    const minute = Math.round(degrees / 6) % 60;
    return hours * 60 + minute;
  }
  const hour12raw = Math.round(degrees / 30) % 12;
  const isPm = Math.floor(currentMinutes / 60) >= 12;
  let hour24 = hour12raw === 0 ? 12 : hour12raw;
  if (isPm) {
    if (hour24 < 12) hour24 += 12;
  } else if (hour24 === 12) {
    hour24 = 0;
  }
  // Choosing an hour resets the minute hand to 12.
  return hour24 * 60;
}

function PresetIcon({ kind }: { kind: "sunrise" | "sun" | "moon" }): React.ReactElement {
  if (kind === "sunrise") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
        <path d="M12 4v2.4M4.6 9.8 6.3 11.5M19.4 9.8l-1.7 1.7M2.5 18h19M6 18a6 6 0 0 1 12 0" />
      </svg>
    );
  }
  if (kind === "moon") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.5 14.2A8.2 8.2 0 1 1 9.8 3.5a6.4 6.4 0 0 0 10.7 10.7Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.4v2.1M12 19.5v2.1M4.2 4.2l1.5 1.5M18.3 18.3l1.5 1.5M2.4 12h2.1M19.5 12h2.1M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5" />
    </svg>
  );
}

function ClockDial({
  minutesOfDay,
  previewMinutes,
  mode,
  disabled,
  onChange,
  onPreviewChange,
  onHourPicked,
  onMinutePicked,
  onDone,
}: {
  minutesOfDay: number;
  previewMinutes: number | null;
  mode: RingMode;
  disabled: boolean;
  onChange: (minutes: number) => void;
  onPreviewChange: (minutes: number | null) => void;
  onHourPicked: () => void;
  onMinutePicked: () => void;
  onDone: () => void;
}): React.ReactElement {
  const [dragging, setDragging] = useState(false);
  const gestureMode = useRef<RingMode | null>(null);

  // While hovering, the hands follow the preview candidate; dragging commits
  // live, so in both cases the face simply shows the candidate value.
  const shown = previewMinutes ?? minutesOfDay;
  const hours = Math.floor(shown / 60) % 24;
  const minutes = shown % 60;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const hourTarget = ((hours % 12) + minutes / 60) * 30;
  const minuteTarget = minutes * 6;

  // Hands live on an unwrapped angle so transitions always take the short,
  // continuous path. Adjusted during render (React's derived-state pattern)
  // whenever the time target moves, so the first paint already carries the
  // new transform.
  const [angles, setAngles] = useState({
    hour: hourTarget,
    minute: minuteTarget,
  });
  const [lastTarget, setLastTarget] = useState({
    hour: hourTarget,
    minute: minuteTarget,
  });
  if (lastTarget.hour !== hourTarget || lastTarget.minute !== minuteTarget) {
    setLastTarget({ hour: hourTarget, minute: minuteTarget });
    setAngles((prev) => ({
      hour: unwindAngle(prev.hour, hourTarget),
      minute: unwindAngle(prev.minute, minuteTarget),
    }));
  }

  const previewing = previewMinutes !== null && !dragging;
  const sectorCenter = mode === "hour" ? (hours % 12) * 30 : minutes * 6;
  const sectorHalf = mode === "hour" ? 15 : 3.6;
  const sector = ringSectorPath(
    sectorCenter - sectorHalf,
    sectorCenter + sectorHalf,
    72,
    95,
  );

  function angleFor(clientX: number, clientY: number, element: SVGSVGElement): number {
    const rect = element.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 200 - 100;
    const y = ((clientY - rect.top) / rect.height) * 200 - 100;
    const degrees = (Math.atan2(y, x) * 180) / Math.PI;
    return (degrees + 90 + 360) % 360;
  }

  function step(deltaHours: number, deltaMinutes: number): void {
    onPreviewChange(null);
    if (mode === "hour") {
      const nextHour = (Math.floor(minutesOfDay / 60) + deltaHours + 24) % 24;
      onChange(nextHour * 60 + (minutesOfDay % 60));
    } else {
      const currentHour = Math.floor(minutesOfDay / 60);
      const nextMinute = (minutes + deltaMinutes + 60) % 60;
      onChange(currentHour * 60 + nextMinute);
    }
  }

  return (
    <svg
      className={`clock-dial mode-${mode}${dragging ? " dragging" : ""}${previewing ? " previewing" : ""}`}
      viewBox="0 0 200 200"
      role="slider"
      tabIndex={0}
      aria-label={mode === "hour" ? "Hour dial" : "Minute dial"}
      aria-valuemin={0}
      aria-valuemax={1439}
      aria-valuenow={minutesOfDay}
      aria-valuetext={formatTime12(minutesOfDay)}
      aria-describedby="clock-hint"
      aria-disabled={disabled}
      onPointerDown={(event) => {
        if (disabled) return;
        event.preventDefault();
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Synthetic pointers (tests) have no capturable pointer id.
        }
        gestureMode.current = mode;
        setDragging(true);
        onPreviewChange(null);
        onChange(
          valueFromAngle(
            angleFor(event.clientX, event.clientY, event.currentTarget),
            mode,
            minutesOfDay,
          ),
        );
      }}
      onPointerMove={(event) => {
        if (disabled) return;
        const degrees = angleFor(event.clientX, event.clientY, event.currentTarget);
        if (gestureMode.current !== null) {
          if (gestureMode.current !== mode) return;
          onChange(valueFromAngle(degrees, mode, minutesOfDay));
          return;
        }
        if (event.pointerType === "touch") return;
        onPreviewChange(valueFromAngle(degrees, mode, minutesOfDay));
      }}
      onPointerUp={(event) => {
        if (gestureMode.current === null) return;
        const picked = gestureMode.current;
        gestureMode.current = null;
        setDragging(false);
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          // Pointer capture already released.
        }
        // Releasing the hour hand advances to minutes; releasing the minute
        // hand advances to AM/PM.
        if (picked === "hour") onHourPicked();
        else onMinutePicked();
      }}
      onPointerCancel={() => {
        gestureMode.current = null;
        setDragging(false);
      }}
      onPointerLeave={() => {
        if (gestureMode.current === null) onPreviewChange(null);
      }}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === "ArrowUp" || event.key === "ArrowRight") {
          event.preventDefault();
          if (mode === "minute" && event.shiftKey) step(0, 5);
          else step(1, 1);
        } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
          event.preventDefault();
          if (mode === "minute" && event.shiftKey) step(0, -5);
          else step(-1, -1);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onDone();
        } else if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          if (mode === "hour") onHourPicked();
          else onMinutePicked();
        }
      }}
    >
      <circle className="clock-face" cx={CX} cy={CY} r="95" />
      <circle className="clock-ring" cx={CX} cy={CY} r="72" />
      <path className="clock-sector" d={sector} />

      {Array.from({ length: 60 }, (_, index) => {
        const major = index % 5 === 0;
        return (
          <line
            key={index}
            className={`clock-tick${major ? " major" : ""}`}
            x1="100"
            y1={major ? 76 : 82}
            x2="100"
            y2="90"
            transform={`rotate(${index * 6} 100 100)`}
          />
        );
      })}

      <g className="clock-nums hours" aria-hidden="true">
        {HOUR_LABELS.map((value, index) => {
          const point = polar(index * 30, 62);
          return (
            <text
              key={value}
              className={`clock-num${value === hour12 ? " on" : ""}`}
              x={point.x}
              y={point.y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {value}
            </text>
          );
        })}
      </g>

      <g className="clock-nums minutes" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => {
          const value = index * 5;
          const point = polar(index * 30, 62);
          const on = minutes % 5 === 0 && value === minutes;
          return (
            <text
              key={value}
              className={`clock-num${on ? " on" : ""}`}
              x={point.x}
              y={point.y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {String(value).padStart(2, "0")}
            </text>
          );
        })}
      </g>

      <g
        className="clock-hand hour"
        style={{ transform: `rotate(${angles.hour}deg)` }}
      >
        <line x1="100" y1="110" x2="100" y2="54" />
      </g>
      <g
        className="clock-hand minute"
        style={{ transform: `rotate(${angles.minute}deg)` }}
      >
        <line x1="100" y1="112" x2="100" y2="25" />
        <circle className="clock-hand-knob" cx="100" cy="28" r="4.6" />
      </g>
      <circle className="clock-pin-halo" cx={CX} cy={CY} r="7.5" />
      <circle className="clock-pin" cx={CX} cy={CY} r="3.6" />
    </svg>
  );
}

function PeriodDial({
  isPm,
  disabled,
  onPick,
}: {
  isPm: boolean;
  disabled: boolean;
  onPick: (periodPm: boolean) => void;
}): React.ReactElement {
  const amRef = useRef<HTMLButtonElement | null>(null);
  const pmRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    (isPm ? pmRef : amRef).current?.focus({ preventScroll: true });
  }, [isPm]);
  return (
    <div className="period-dial" role="group" aria-label="Choose AM or PM">
      <button
        ref={amRef}
        type="button"
        className={`period-half am${!isPm ? " on" : ""}`}
        aria-pressed={!isPm}
        disabled={disabled}
        onClick={() => onPick(false)}
      >
        <span className="period-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 4v2.4M4.8 9.8 6.4 11.4M19.2 9.8l-1.6 1.6M2.6 18h18.8M6 18a6 6 0 0 1 12 0" />
          </svg>
        </span>
        <span className="p-label">AM</span>
        <span className="p-sub">Morning</span>
      </button>
      <span className="period-divider" aria-hidden="true" />
      <button
        ref={pmRef}
        type="button"
        className={`period-half pm${isPm ? " on" : ""}`}
        aria-pressed={isPm}
        disabled={disabled}
        onClick={() => onPick(true)}
      >
        <span className="period-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.5 14.2A8.2 8.2 0 1 1 9.8 3.5a6.4 6.4 0 0 0 10.7 10.7Z" />
          </svg>
        </span>
        <span className="p-label">PM</span>
        <span className="p-sub">Evening</span>
      </button>
    </div>
  );
}

export interface ClockPickerProps {
  /** Canonical 24-hour "HH:MM" or "" when unscheduled. */
  value: string;
  /** Raw minutes text from the quick-add field, for the end-time preview. */
  duration: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onDone: () => void;
}

export default function ClockPicker({
  value,
  duration,
  disabled,
  onChange,
  onDone,
}: ClockPickerProps): React.ReactElement {
  const parsed = parseStartTime(value);
  const minutesOfDay = parsed ?? DEFAULT_TIME;
  const hours24 = Math.floor(minutesOfDay / 60);
  const isPm = hours24 >= 12;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutePart = minutesOfDay % 60;
  const canonicalDigital = `${String(hour12).padStart(2, "0")}:${String(
    minutePart,
  ).padStart(2, "0")}`;
  const [mode, setMode] = useState<DialMode>(() =>
    parsed === null ? "hour" : "minute",
  );
  // Raw text while the 12-hour field is being edited; null shows the
  // canonical value derived from `value`.
  const [draft, setDraft] = useState<string | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  // While hovering the dial, every readout follows the preview candidate so
  // the exact hour and minute are visible before anything is committed.
  const shownMinutes = preview ?? minutesOfDay;
  const shownHours24 = Math.floor(shownMinutes / 60);
  const shownIsPm = shownHours24 >= 12;
  const shownHour12 = shownHours24 % 12 === 0 ? 12 : shownHours24 % 12;
  const shownMinute = shownMinutes % 60;
  const previewCanonical = `${String(shownHour12).padStart(2, "0")}:${String(
    shownMinute,
  ).padStart(2, "0")}`;
  const previewing = preview !== null && draft === null;
  const digitalValue =
    draft ?? (previewing ? previewCanonical : value.trim() === "" ? "" : canonicalDigital);
  const previewLabel = previewing ? formatTime12(preview) : null;

  function handleDraft(raw: string): void {
    const next = raw.replace(/[^\d:]/g, "").slice(0, 5);
    setDraft(next);
    // Accept "9:30", "12:05", and compact "930" / "1230" while typing.
    let hourInput: number;
    let minuteInput: number;
    const colon = /^(\d{1,2}):(\d{2})$/.exec(next);
    const compact = /^(\d{3,4})$/.exec(next);
    if (colon !== null) {
      hourInput = Number(colon[1]);
      minuteInput = Number(colon[2]);
    } else if (compact !== null) {
      const digits = compact[1];
      hourInput = Number(digits.slice(0, digits.length - 2));
      minuteInput = Number(digits.slice(-2));
    } else {
      return;
    }
    if (hourInput < 1 || hourInput > 12 || minuteInput > 59) return;
    let nextHour = hourInput % 12;
    if (isPm) nextHour += 12;
    onChange(
      `${String(nextHour).padStart(2, "0")}:${String(minuteInput).padStart(2, "0")}`,
    );
  }

  function commitMinutes(total: number): void {
    setDraft(null);
    onChange(formatTime(total));
  }

  /** Final clock step: apply AM/PM, commit the time and close the panel. */
  function pickPeriod(periodPm: boolean): void {
    const next =
      periodPm === isPm
        ? minutesOfDay
        : minutesOfDay + (periodPm ? 720 : -720);
    setDraft(null);
    onChange(formatTime(next));
    onDone();
  }

  function selectMode(next: DialMode): void {
    setPreview(null);
    setMode(next);
  }

  const durationNumber = Number.parseInt(duration, 10);
  const endBase = preview ?? parsed;
  let endText: string;
  let endWarn = false;
  if (endBase === null) {
    endText = "No start time yet";
  } else if (duration.trim() === "" || !Number.isFinite(durationNumber)) {
    endText = "Add minutes to see the end";
  } else if (durationNumber < 15) {
    endText = "Minimum duration is 15 min";
    endWarn = true;
  } else if (durationNumber > 480) {
    endText = "Maximum duration is 480 min";
    endWarn = true;
  } else {
    const end = endBase + durationNumber;
    if (end > 1440) {
      endText = "Would run past midnight";
      endWarn = true;
    } else {
      endText = `Ends ${formatTime12(end)} · ${durationNumber} min`;
    }
  }

  const hint =
    mode === "hour"
      ? "Drag or tap to pick the hour"
      : mode === "minute"
        ? "Drag or tap to pick the minutes"
        : "Choose AM or PM";

  return (
    <div className="clock-panel" role="dialog" aria-label="Start time picker">
      <div className="clock-stage">
        {mode === "period" ? (
          <PeriodDial isPm={isPm} disabled={disabled} onPick={pickPeriod} />
        ) : (
          <ClockDial
            minutesOfDay={minutesOfDay}
            previewMinutes={preview}
            mode={mode}
            disabled={disabled}
            onChange={commitMinutes}
            onPreviewChange={setPreview}
            onHourPicked={() => selectMode("minute")}
            onMinutePicked={() => selectMode("period")}
            onDone={onDone}
          />
        )}
        <span id="clock-hint" className="sr-only">
          Drag or tap the dial to pick the hour and minutes, then choose AM or
          PM. Arrow keys adjust the selected hand; Shift steps minutes by five.
        </span>
        <p className="clock-hint" aria-hidden="true">
          {previewLabel !== null ? (
            <span className="clock-live">{previewLabel}</span>
          ) : (
            hint
          )}
        </p>
      </div>

      <div className="clock-controls">
        <div className="clock-steps" role="group" aria-label="Time steps">
          <button
            type="button"
            className={`clock-step-tab${mode === "hour" ? " on" : ""}`}
            aria-current={mode === "hour" ? "step" : undefined}
            disabled={disabled}
            onClick={() => selectMode("hour")}
          >
            <span>Hour</span>
            <b>{shownHour12}</b>
          </button>
          <button
            type="button"
            className={`clock-step-tab${mode === "minute" ? " on" : ""}`}
            aria-current={mode === "minute" ? "step" : undefined}
            disabled={disabled}
            onClick={() => selectMode("minute")}
          >
            <span>Minute</span>
            <b>{String(shownMinute).padStart(2, "0")}</b>
          </button>
          <button
            type="button"
            className={`clock-step-tab${mode === "period" ? " on" : ""}`}
            aria-current={mode === "period" ? "step" : undefined}
            disabled={disabled}
            onClick={() => selectMode("period")}
          >
            <span>AM/PM</span>
            <b>{shownIsPm ? "PM" : "AM"}</b>
          </button>
        </div>

        <div className="clock-readout">
          <label className="clock-digital-label" htmlFor="quick-start-input">
            Start time · 12-hour
          </label>
          <div className="clock-digital-row">
            <input
              id="quick-start-input"
              className={`clock-digital${previewing ? " preview" : ""}`}
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="9:30"
              value={digitalValue}
              disabled={disabled}
              aria-label="Start time, 12-hour, for example 9:30"
              onChange={(event) => handleDraft(event.target.value)}
              onBlur={() => setDraft(null)}
            />
            <span
              className={`clock-period-tag${previewing ? " preview" : ""}`}
              aria-hidden="true"
            >
              {shownIsPm ? "PM" : "AM"}
            </span>
          </div>
          <p className={`clock-end${endWarn ? " warn" : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
            <span>{endText}</span>
          </p>
        </div>

        <div className="clock-picks">
          <span className="clock-picks-label">Quick picks</span>
          <div className="clock-presets" role="group" aria-label="Common start times">
            {PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                className={`clock-preset${parsed === preset.minutes ? " on" : ""}`}
                aria-label={`${preset.label}, ${preset.value}`}
                title={preset.label}
                disabled={disabled}
                onClick={() => commitMinutes(preset.minutes)}
              >
                <PresetIcon kind={preset.icon} />
                {preset.value}
              </button>
            ))}
          </div>
        </div>

        <div className="clock-actions">
          <button
            className="btn ghost small"
            type="button"
            disabled={disabled || value.trim() === ""}
            onClick={() => {
              setDraft(null);
              setPreview(null);
              onChange("");
              setMode("hour");
            }}
          >
            Clear
          </button>
          <button
            className="btn primary small"
            type="button"
            disabled={disabled}
            onClick={onDone}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
