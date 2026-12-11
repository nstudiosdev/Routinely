// Chronotype presets: research-backed starting points for a new user's sleep,
// peak and scheduling windows. Pure functions, no React, so the arithmetic is
// headless-testable.
//
// What the defaults encode:
// - Sleep need by age (National Sleep Foundation / AASM): teens 8-10 h,
//   adults 7-9 h, 65+ 7-8 h. We take the middle of each band.
// - Chronotype timing (Roenneberg's Munich ChronoType work): the biological
//   clock runs later in adolescence and earlier in later life, so the same
//   preset shifts its wake time with the age band.
// - Cognitive peak: hardest work lands 2.5-5.5 h after wake for morning types
//   and 8.5-13 h after wake for evening types.
// - Naps are not a substitute for sleep: a night owl still gets one protected
//   sleep window, just later. The preset never shortens sleep to buy focus.
//
// Everything snaps to 15 minutes, the grid's resolution. The schedulable
// window stays inside the worker's hard 07:00-23:00 bounds.

export type Chronotype = "early_bird" | "night_owl" | "custom";
export type PresetChronotype = Exclude<Chronotype, "custom">;
export type AgeBand = "teen" | "adult" | "senior" | "unknown";

export const CHRONOTYPE_LABELS: Record<Chronotype, string> = {
  early_bird: "Early bird",
  night_owl: "Night owl",
  custom: "Custom",
};

export const CHRONOTYPE_BLURBS: Record<Chronotype, string> = {
  early_bird: "Sharpest in the morning, asleep before midnight.",
  night_owl: "Sharpest in the evening, wakes late, one protected sleep block.",
  custom: "Set your own sleep and peak windows.",
};

/** Worker grid bounds; the schedulable window never leaves them. */
export const GRID_START = 7 * 60;
export const GRID_END = 23 * 60;

/** Middle of each sleep-need band, in minutes. */
const SLEEP_MINUTES: Record<AgeBand, number> = {
  teen: 510, // 8.5 h
  adult: 480, // 8 h
  senior: 450, // 7.5 h
  unknown: 480,
};

/** Typical wake time per preset for an adult, in minutes. */
const WAKE_BASE: Record<PresetChronotype, number> = {
  early_bird: 6 * 60, // 06:00
  night_owl: 8 * 60 + 30, // 08:30
};

/** Adolescence delays the clock; later life advances it. */
const AGE_WAKE_SHIFT: Record<AgeBand, number> = {
  teen: 30,
  adult: 0,
  senior: -30,
  unknown: 0,
};

/** Peak window as offsets from wake, in minutes. */
const PEAK_OFFSETS: Record<PresetChronotype, readonly [number, number]> = {
  early_bird: [150, 330], // 2.5 h to 5.5 h after wake
  night_owl: [510, 780], // 8.5 h to 13 h after wake
};

/** A derived plan; every value is minutes from midnight (0-1439). */
export interface RhythmPlan {
  wake: number;
  bed: number;
  peakStart: number;
  peakEnd: number;
  availableStart: number;
  availableEnd: number;
  caffeineCutoff: number;
  windDownStart: number;
}

export function ageBand(age: number | null): AgeBand {
  if (age === null || !Number.isFinite(age)) return "unknown";
  if (age >= 13 && age <= 17) return "teen";
  if (age >= 18 && age <= 64) return "adult";
  if (age >= 65) return "senior";
  return "unknown";
}

function mod1440(minutes: number): number {
  return ((minutes % 1440) + 1440) % 1440;
}

function clamp(minutes: number, low: number, high: number): number {
  return Math.min(Math.max(minutes, low), high);
}

/** 00:00-23:59 minutes to zero-padded HH:MM. */
export function minutesToHHMM(minutes: number): string {
  const value = mod1440(Math.round(minutes));
  const h = Math.floor(value / 60);
  const m = value % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** HH:MM to minutes, or null when the value is not a real clock time. */
export function hhmmToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** 0-1439 minutes to a 12-hour clock label ("8:30 AM", "12:15 AM"). */
export function formatClock(minutes: number): string {
  const value = mod1440(Math.round(minutes));
  const h24 = Math.floor(value / 60);
  const m = value % 60;
  const suffix = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/**
 * Derives a full plan from a preset and an age. `null` age falls back to the
 * adult band, so the panel can preview before the user types a number.
 */
export function derivePreset(
  chronotype: PresetChronotype,
  age: number | null,
): RhythmPlan {
  const band = ageBand(age);
  const wake = clamp(
    WAKE_BASE[chronotype] + AGE_WAKE_SHIFT[band],
    5 * 60,
    10 * 60,
  );
  const bed = mod1440(wake - SLEEP_MINUTES[band]);

  const [peakOffsetStart, peakOffsetEnd] = PEAK_OFFSETS[chronotype];
  const peakStart = mod1440(wake + peakOffsetStart);
  const peakEnd = Math.min(wake + peakOffsetEnd, GRID_END);

  // A bedtime after midnight is still tonight's window: measure it as
  // absolute minutes so the schedulable end clamps to 23:00.
  const bedAbsolute = bed >= wake ? bed : bed + 1440;
  const availableStart = clamp(wake, GRID_START, GRID_END - 60);
  const availableEnd = clamp(bedAbsolute, availableStart + 60, GRID_END);

  return {
    wake,
    bed,
    peakStart,
    peakEnd: peakEnd > peakStart ? peakEnd : Math.min(peakStart + 180, GRID_END),
    availableStart,
    availableEnd,
    caffeineCutoff: mod1440(bed - 8 * 60),
    windDownStart: mod1440(bed - 60),
  };
}

/** A custom plan: the user's own sleep edges, with the grid clamp applied. */
export function deriveCustom(
  sleepStart: string,
  sleepEnd: string,
): RhythmPlan | null {
  const bed = hhmmToMinutes(sleepStart);
  const wake = hhmmToMinutes(sleepEnd);
  if (bed === null || wake === null || bed === wake) return null;

  const bedAbsolute = bed >= wake ? bed : bed + 1440;
  const availableStart = clamp(wake, GRID_START, GRID_END - 60);
  const availableEnd = clamp(bedAbsolute, availableStart + 60, GRID_END);
  // With no measured chronotype, the default peak sits 3-6 h after wake.
  const peakStart = mod1440(wake + 180);
  const peakEnd = Math.min(wake + 360, GRID_END);

  return {
    wake,
    bed,
    peakStart,
    peakEnd: peakEnd > peakStart ? peakEnd : Math.min(peakStart + 180, GRID_END),
    availableStart,
    availableEnd,
    caffeineCutoff: mod1440(bed - 8 * 60),
    windDownStart: mod1440(bed - 60),
  };
}

/** True when every value is on the 15-minute grid. */
export function isQuarterAligned(plan: RhythmPlan): boolean {
  return Object.values(plan).every((minutes) => minutes % 15 === 0);
}

/** The settings keys a preset writes; the shape `PUT /api/settings` accepts. */
export interface RhythmSettings {
  chronotype: Chronotype;
  age: number;
  sleepStart: string;
  sleepEnd: string;
  peakStart: string;
  peakEnd: string;
  availableHoursStart: string;
  availableHoursEnd: string;
}

export function planToSettings(
  chronotype: Chronotype,
  age: number,
  plan: RhythmPlan,
): RhythmSettings {
  return {
    chronotype,
    age,
    sleepStart: minutesToHHMM(plan.bed),
    sleepEnd: minutesToHHMM(plan.wake),
    peakStart: minutesToHHMM(plan.peakStart),
    peakEnd: minutesToHHMM(plan.peakEnd),
    availableHoursStart: minutesToHHMM(plan.availableStart),
    availableHoursEnd: minutesToHHMM(plan.availableEnd),
  };
}
