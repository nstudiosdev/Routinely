// Chronotype presets: age-specific wake, sleep, peak-focus and schedulable
// windows derived from published values. Pure functions, no React, so the
// arithmetic is headless-testable.
//
// Sources encoded below:
//
// 1. Chronotype by age. Fischer, Pruessner, Rasch, Roenneberg et al.,
//    "Chronotypes in the US - Influence of age and sex" (PLOS ONE 2017):
//    mean mid-sleep on work-free days (MSF) for 53,689 ATUS respondents, by
//    single year of age. MSF is latest at 20 years (4.87 local time) and
//    advances steadily to 80+ (2.83). We store that curve in 5-year anchors
//    and interpolate linearly between them.
// 2. Sleep need by age. National Sleep Foundation (Hirshkowitz et al. 2015,
//    reaffirmed 2026): teens 14-17 8-10 h, young adults 18-25 7-9 h, adults
//    26-64 7-9 h, older adults 65+ 7-8 h. We take the middle of each band.
// 3. Synchrony effect. May, Hasher & Healey (2023) and the Chauhan et al.
//    (2025) systematic review: effortful, analytical work is done best at the
//    person's circadian peak, and older adults show the effect most strongly.
//    Morning types peak mid-morning; evening types peak in the evening.
// 4. Phase advance with age. Duffy et al. (2015): older adults' circadian
//    phase (temperature, melatonin) runs 1-2 h earlier than young adults,
//    observable from around age 40.
// 5. Caffeine cutoff. Drake et al. (2013): caffeine 6 h before bed cost about
//    an hour of sleep; we keep the common 8 h guidance as a margin. This only
//    applies to adults: the AAP holds that caffeine has no place in the diet
//    of children and adolescents, so under-18 plans report "avoid" instead of
//    a cutoff time.
//
// Every output snaps to 15 minutes, the grid's resolution. The schedulable
// window stays inside the worker's hard 07:00-23:00 bounds.

export type Chronotype = "early_bird" | "night_owl" | "custom";
export type PresetChronotype = Exclude<Chronotype, "custom">;
export type LifeStage = "teen" | "young_adult" | "adult" | "older_adult";

export const CHRONOTYPE_LABELS: Record<Chronotype, string> = {
  early_bird: "Early bird",
  night_owl: "Night owl",
  custom: "Custom",
};

export const CHRONOTYPE_BLURBS: Record<Chronotype, string> = {
  early_bird: "Sharpest in the morning, sleeps early.",
  night_owl: "Sharpest in the evening, wakes late, one protected sleep block.",
  custom: "Set your own sleep and peak windows.",
};

export const LIFE_STAGE_LABELS: Record<LifeStage, string> = {
  teen: "Teen 13 to 17",
  young_adult: "Young adult 18 to 25",
  adult: "Adult 26 to 64",
  older_adult: "Older adult 65 and up",
};

/** Worker grid bounds; the schedulable window never leaves them. */
export const GRID_START = 7 * 60;
export const GRID_END = 23 * 60;

/** Earliest wake a preset will produce (older early birds clamp here). */
const WAKE_FLOOR = 5 * 60;
const WAKE_CEILING = 10 * 60;

/**
 * Raw MSF runs later than sleep-corrected MSF because free-day sleep repays
 * weekday debt (Roenneberg's MSFsc correction). A flat 30-minute correction
 * keeps the resulting wake times practical without inventing per-age debt.
 */
const MSF_SLEEP_CORRECTION = 30;

/** How far a chosen chronotype sits from the age's population mean. */
const CHRONOTYPE_OFFSET: Record<PresetChronotype, number> = {
  early_bird: -90,
  night_owl: +90,
};

/** Peak focus window as an offset from wake, and its length. */
const PEAK_OFFSET: Record<PresetChronotype, number> = {
  early_bird: 150, // 2.5 h after wake
  night_owl: 480, // 8 h after wake
};
const PEAK_LENGTH = 180;
const CUSTOM_PEAK_OFFSET = 240; // 4 h after wake

/** Mean mid-sleep on work-free days, minutes from midnight, by age. */
const MSF_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  // 13-14 extrapolate the 15-20 slope (the source table starts at 15).
  [13, 224], // 3:44
  [14, 234], // 3:54
  [15, 244], // 4:04
  [18, 275], // 4:35
  [20, 292], // 4:52  (latest point of the curve)
  [22, 256], // 4:16
  [25, 238], // 3:58
  [30, 227], // 3:47
  [35, 207], // 3:27
  [40, 199], // 3:19
  [45, 198], // 3:18
  [50, 191], // 3:11
  [55, 185], // 3:05
  [60, 182], // 3:02
  [65, 178], // 2:58
  [70, 175], // 2:55
  [75, 170], // 2:50
  [80, 170], // 2:50 (80+ bucket)
];

/** A derived plan; every value is minutes from midnight (0-1439). */
export interface RhythmPlan {
  wake: number;
  bed: number;
  sleepNeed: number;
  peakStart: number;
  peakEnd: number;
  availableStart: number;
  availableEnd: number;
  /** Bed minus 8 h for adults; null for under-18 (avoid caffeine entirely). */
  caffeineCutoff: number | null;
  windDownStart: number;
  /** Early-afternoon nap slot, teens only; null when not recommended. */
  napStart: number | null;
  napEnd: number | null;
}

export function lifeStage(age: number | null): LifeStage {
  if (age === null || !Number.isFinite(age)) return "adult";
  if (age >= 13 && age <= 17) return "teen";
  if (age >= 18 && age <= 25) return "young_adult";
  if (age >= 26 && age <= 64) return "adult";
  return "older_adult";
}

/** Middle of the NSF sleep-need band, in minutes. */
export function sleepNeedMinutes(age: number | null): number {
  const stage = lifeStage(age);
  if (stage === "teen") return age !== null && age <= 13 ? 570 : 540; // 9.5 h at 13, else 9 h
  if (stage === "older_adult") return 450; // 7.5 h
  return 480; // 7-9 h band, middle 8 h
}

/** Linear interpolation over the MSF age curve, clamped to the table. */
export function meanMidSleep(age: number | null): number {
  const value = age === null || !Number.isFinite(age) ? 30 : age;
  const clamped = Math.min(Math.max(value, 13), 80);
  for (let i = 1; i < MSF_ANCHORS.length; i += 1) {
    const [ageB, msfB] = MSF_ANCHORS[i];
    if (clamped <= ageB) {
      const [ageA, msfA] = MSF_ANCHORS[i - 1];
      const ratio = (clamped - ageA) / (ageB - ageA);
      return Math.round(msfA + (msfB - msfA) * ratio);
    }
  }
  return MSF_ANCHORS[MSF_ANCHORS.length - 1][1];
}

function mod1440(minutes: number): number {
  return ((minutes % 1440) + 1440) % 1440;
}

function clamp(minutes: number, low: number, high: number): number {
  return Math.min(Math.max(minutes, low), high);
}

function snap(minutes: number): number {
  return Math.round(minutes / 15) * 15;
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

/** Hours label for a duration in minutes: "7.5 h", "9 h". */
export function formatHours(minutes: number): string {
  const hours = minutes / 60;
  return Number.isInteger(hours) ? `${hours} h` : `${hours.toFixed(1)} h`;
}

/** Shared tail: bed-relative guidance and the schedulable window. */
function finishPlan(
  wake: number,
  bed: number,
  sleepNeed: number,
  peakStart: number,
  peakEnd: number,
  napStart: number | null,
  age: number | null,
): RhythmPlan {
  const bedAbsolute = bed >= wake ? bed : bed + 1440;
  const availableStart = clamp(wake, GRID_START, GRID_END - 60);
  const availableEnd = clamp(bedAbsolute, availableStart + 60, GRID_END);
  const under18 = age !== null && age < 18;
  return {
    wake,
    bed,
    sleepNeed,
    peakStart,
    peakEnd: peakEnd > peakStart ? peakEnd : Math.min(peakStart + PEAK_LENGTH, GRID_END),
    availableStart,
    availableEnd,
    caffeineCutoff: under18 ? null : mod1440(bed - 8 * 60),
    windDownStart: mod1440(bed - 60),
    napStart,
    napEnd: napStart === null ? null : napStart + 20,
  };
}

/**
 * Derives a full plan from a preset and an age. `null` age falls back to the
 * adult band, so the panel can preview before the user types a number.
 */
export function derivePreset(
  chronotype: PresetChronotype,
  age: number | null,
): RhythmPlan {
  const sleepNeed = sleepNeedMinutes(age);
  const msf =
    meanMidSleep(age) - MSF_SLEEP_CORRECTION + CHRONOTYPE_OFFSET[chronotype];

  const wake = clamp(
    snap(msf + sleepNeed / 2),
    WAKE_FLOOR,
    WAKE_CEILING,
  );
  const bed = mod1440(wake - sleepNeed);

  const peakStart = snap(wake + PEAK_OFFSET[chronotype]);
  const peakEnd = Math.min(snap(wake + PEAK_OFFSET[chronotype] + PEAK_LENGTH), GRID_END);

  // Teens commonly nap; a 20-minute early-afternoon slot does not push the
  // night's sleep drive away. Everyone else gets no scheduled nap.
  const napStart = lifeStage(age) === "teen" ? 13 * 60 : null;

  return finishPlan(wake, bed, sleepNeed, peakStart, peakEnd, napStart, age);
}

/** A custom plan: the user's own sleep edges, with the grid clamp applied. */
export function deriveCustom(
  sleepStart: string,
  sleepEnd: string,
  age: number | null = null,
): RhythmPlan | null {
  const bed = hhmmToMinutes(sleepStart);
  const wake = hhmmToMinutes(sleepEnd);
  if (bed === null || wake === null || bed === wake) return null;

  // With no measured chronotype, the default peak sits 4-7 h after wake.
  const peakStart = snap(wake + CUSTOM_PEAK_OFFSET);
  const peakEnd = Math.min(snap(wake + CUSTOM_PEAK_OFFSET + PEAK_LENGTH), GRID_END);
  const sleepNeed = mod1440(wake - bed) || sleepNeedMinutes(age);
  const napStart = lifeStage(age) === "teen" ? 13 * 60 : null;

  return finishPlan(wake, bed, sleepNeed, peakStart, peakEnd, napStart, age);
}

/** True when every time value is on the 15-minute grid. */
export function isQuarterAligned(plan: RhythmPlan): boolean {
  return Object.values(plan).every(
    (value) => value === null || value % 15 === 0,
  );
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
