// Chronotype presets: age-specific wake, sleep, peak-focus and schedulable
// windows derived from published values. Pure functions, no React, so the
// arithmetic is headless-testable.
//
// Two shapes:
//  - Fixed plans (Early bird / Night owl): one wake time, one protected sleep
//    window, one peak focus window, all derived from age.
//  - Flexible plan (Custom): the user works across day and evening with no
//    fixed bedtime, so the plan has no fixed wake/sleep/peak. The schedulable
//    window is the whole grid and the worker is told not to assume a rhythm.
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
// Every fixed output snaps to 15 minutes, the grid's resolution. The
// schedulable window stays inside the worker's hard 07:00-23:00 bounds.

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
  custom: "Works day and night, no fixed sleep schedule.",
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

interface PlanBase {
  sleepNeed: number;
  availableStart: number;
  availableEnd: number;
  /** Early-afternoon nap slot, teens only; null when not recommended. */
  napStart: number | null;
  napEnd: number | null;
}

/** One wake time, one sleep window, one peak. */
export interface FixedPlan extends PlanBase {
  flexible: false;
  wake: number;
  bed: number;
  peakStart: number;
  peakEnd: number;
  /** Bed minus 8 h for adults; null for under-18 (avoid caffeine entirely). */
  caffeineCutoff: number | null;
  windDownStart: number;
}

/** Day and night, no fixed sleep schedule. */
export interface FlexiblePlan extends PlanBase {
  flexible: true;
  wake: null;
  bed: null;
  peakStart: null;
  peakEnd: null;
  caffeineCutoff: null;
  windDownStart: null;
}

export type RhythmPlan = FixedPlan | FlexiblePlan;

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

function schedulableWindow(wake: number, bed: number): {
  availableStart: number;
  availableEnd: number;
} {
  const bedAbsolute = bed >= wake ? bed : bed + 1440;
  const availableStart = clamp(wake, GRID_START, GRID_END - 60);
  return {
    availableStart,
    availableEnd: clamp(bedAbsolute, availableStart + 60, GRID_END),
  };
}

/**
 * Derives a fixed plan (Early bird / Night owl). `null` age falls back to the
 * adult band, so the panel can preview before the user types a number.
 */
export function derivePreset(
  chronotype: PresetChronotype,
  age: number | null,
): FixedPlan {
  const sleepNeed = sleepNeedMinutes(age);
  const msf =
    meanMidSleep(age) - MSF_SLEEP_CORRECTION + CHRONOTYPE_OFFSET[chronotype];

  const wake = clamp(snap(msf + sleepNeed / 2), WAKE_FLOOR, WAKE_CEILING);
  const bed = mod1440(wake - sleepNeed);
  const { availableStart, availableEnd } = schedulableWindow(wake, bed);

  const peakStart = snap(wake + PEAK_OFFSET[chronotype]);
  const peakEnd = Math.min(
    snap(wake + PEAK_OFFSET[chronotype] + PEAK_LENGTH),
    GRID_END,
  );

  const under18 = age !== null && age < 18;
  // Teens commonly nap; a 20-minute early-afternoon slot does not push the
  // night's sleep drive away. Everyone else gets no scheduled nap.
  const napStart = lifeStage(age) === "teen" ? 13 * 60 : null;

  return {
    flexible: false,
    sleepNeed,
    wake,
    bed,
    peakStart,
    peakEnd:
      peakEnd > peakStart ? peakEnd : Math.min(peakStart + PEAK_LENGTH, GRID_END),
    availableStart,
    availableEnd,
    caffeineCutoff: under18 ? null : mod1440(bed - 8 * 60),
    windDownStart: mod1440(bed - 60),
    napStart,
    napEnd: napStart === null ? null : napStart + 20,
  };
}

/**
 * Derives the flexible plan (Custom): the whole grid is schedulable, and no
 * wake, bed or peak is assumed. Sleep need is still reported, because a
 * flexible schedule does not remove the need for sleep.
 */
export function deriveFlexible(age: number | null): FlexiblePlan {
  const napStart = lifeStage(age) === "teen" ? 13 * 60 : null;
  return {
    flexible: true,
    sleepNeed: sleepNeedMinutes(age),
    wake: null,
    bed: null,
    peakStart: null,
    peakEnd: null,
    availableStart: 0,
    availableEnd: 24 * 60,
    caffeineCutoff: null,
    windDownStart: null,
    napStart,
    napEnd: napStart === null ? null : napStart + 20,
  };
}

/** True when every schedulable time value is on the 15-minute grid. */
export function isQuarterAligned(plan: RhythmPlan): boolean {
  // The nap is a 20-minute recommendation, not a grid block, so it is exempt.
  const values = [
    plan.availableStart,
    plan.availableEnd,
    plan.sleepNeed,
    plan.wake,
    plan.bed,
    plan.peakStart,
    plan.peakEnd,
    plan.caffeineCutoff,
    plan.windDownStart,
  ];
  return values.every((value) => value === null || value % 15 === 0);
}

/**
 * The settings keys a plan writes; the shape `PUT /api/settings` accepts.
 * A flexible plan clears the fixed windows (`null`) so the worker stops
 * assuming a rhythm.
 */
export interface RhythmSettings {
  chronotype: Chronotype;
  age: number;
  sleepStart: string | null;
  sleepEnd: string | null;
  peakStart: string | null;
  peakEnd: string | null;
  availableHoursStart: string;
  availableHoursEnd: string;
}

/** Like minutesToHHMM, but 24:00 stays 24:00 (a valid window end edge). */
function windowEndHHMM(minutes: number): string {
  return minutes === 24 * 60 ? "24:00" : minutesToHHMM(minutes);
}

export function planToSettings(
  chronotype: Chronotype,
  age: number,
  plan: RhythmPlan,
): RhythmSettings {
  if (plan.flexible) {
    return {
      chronotype: "custom",
      age,
      sleepStart: null,
      sleepEnd: null,
      peakStart: null,
      peakEnd: null,
      availableHoursStart: minutesToHHMM(plan.availableStart),
      availableHoursEnd: windowEndHHMM(plan.availableEnd),
    };
  }
  return {
    chronotype,
    age,
    sleepStart: minutesToHHMM(plan.bed),
    sleepEnd: minutesToHHMM(plan.wake),
    peakStart: minutesToHHMM(plan.peakStart),
    peakEnd: minutesToHHMM(plan.peakEnd),
    availableHoursStart: minutesToHHMM(plan.availableStart),
    availableHoursEnd: windowEndHHMM(plan.availableEnd),
  };
}
