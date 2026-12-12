// @ts-expect-error TS2307: vitest resolves at test time (see api-settings.test.ts).
import { describe, it, expect } from "vitest";
import {
  deriveFlexible,
  derivePreset,
  formatClock,
  formatHours,
  hhmmToMinutes,
  isQuarterAligned,
  lifeStage,
  meanMidSleep,
  minutesToHHMM,
  planToSettings,
  sleepNeedMinutes,
} from "./chronotype.ts";

// The preset math is the only thing a user cannot eyeball: a wrong bed time
// silently eats sleep for a whole week. These pin the age curve, the sleep
// bands, the derived fixed windows, and the flexible plan.

describe("meanMidSleep (ATUS age curve)", () => {
  it("is latest at 20 and advances with age", () => {
    expect(minutesToHHMM(meanMidSleep(20))).toBe("04:52");
    expect(minutesToHHMM(meanMidSleep(35))).toBe("03:27");
    expect(minutesToHHMM(meanMidSleep(70))).toBe("02:55");
    expect(meanMidSleep(20)).toBeGreaterThan(meanMidSleep(35));
    expect(meanMidSleep(35)).toBeGreaterThan(meanMidSleep(70));
  });

  it("interpolates between single-year anchors", () => {
    // 15 = 04:04, 18 = 04:35, so 16 sits one third of the way.
    expect(minutesToHHMM(meanMidSleep(16))).toBe("04:14");
  });
});

describe("lifeStage and sleepNeedMinutes", () => {
  it("maps the NSF bands", () => {
    expect(lifeStage(13)).toBe("teen");
    expect(lifeStage(17)).toBe("teen");
    expect(lifeStage(18)).toBe("young_adult");
    expect(lifeStage(26)).toBe("adult");
    expect(lifeStage(65)).toBe("older_adult");
    expect(lifeStage(null)).toBe("adult");
  });

  it("uses the middle of each recommended band", () => {
    expect(formatHours(sleepNeedMinutes(16))).toBe("9 h");
    expect(formatHours(sleepNeedMinutes(13))).toBe("9.5 h");
    expect(formatHours(sleepNeedMinutes(30))).toBe("8 h");
    expect(formatHours(sleepNeedMinutes(70))).toBe("7.5 h");
  });
});

describe("derivePreset", () => {
  it("age 20 early bird: wake 06:45, sleep 22:45, peak mid-morning", () => {
    const plan = derivePreset("early_bird", 20);
    expect(minutesToHHMM(plan.wake)).toBe("06:45");
    expect(minutesToHHMM(plan.bed)).toBe("22:45");
    expect(minutesToHHMM(plan.peakStart)).toBe("09:15");
    expect(minutesToHHMM(plan.peakEnd)).toBe("12:15");
    expect(minutesToHHMM(plan.availableStart)).toBe("07:00");
    expect(minutesToHHMM(plan.availableEnd)).toBe("22:45");
  });

  it("age 20 night owl: wake 09:45, sleep 01:45, peak evening", () => {
    const plan = derivePreset("night_owl", 20);
    expect(minutesToHHMM(plan.wake)).toBe("09:45");
    expect(minutesToHHMM(plan.bed)).toBe("01:45");
    expect(minutesToHHMM(plan.peakStart)).toBe("17:45");
    expect(minutesToHHMM(plan.peakEnd)).toBe("20:45");
    // A post-midnight bedtime still ends the schedulable window at the grid edge.
    expect(minutesToHHMM(plan.availableStart)).toBe("09:45");
    expect(minutesToHHMM(plan.availableEnd)).toBe("23:00");
  });

  it("teenagers shift later and need 9 h", () => {
    const teen = derivePreset("night_owl", 16);
    expect(formatHours(teen.sleepNeed)).toBe("9 h");
    expect(minutesToHHMM(teen.wake)).toBe("09:45");
    expect(minutesToHHMM(teen.bed)).toBe("00:45");
    expect(minutesToHHMM(teen.peakStart)).toBe("17:45");
    // Teens get a 20-minute early-afternoon nap slot.
    expect(teen.napStart).toBe(13 * 60);
    expect(teen.napEnd).toBe(13 * 60 + 20);
    // And no caffeine cutoff: the AAP advises against caffeine under 18.
    expect(teen.caffeineCutoff).toBeNull();
  });

  it("13-year-olds need more sleep than 16-year-olds", () => {
    const young = derivePreset("early_bird", 13);
    expect(formatHours(young.sleepNeed)).toBe("9.5 h");
    expect(minutesToHHMM(young.wake)).toBe("06:30");
    expect(minutesToHHMM(young.bed)).toBe("21:00");
    expect(young.caffeineCutoff).toBeNull();
  });

  it("35-year-olds wake earlier than 20-year-olds on the same preset", () => {
    const young = derivePreset("early_bird", 20);
    const mid = derivePreset("early_bird", 35);
    expect(mid.wake).toBeLessThan(young.wake);
    expect(minutesToHHMM(mid.wake)).toBe("05:30");
    expect(minutesToHHMM(mid.bed)).toBe("21:30");
    expect(minutesToHHMM(mid.peakStart)).toBe("08:00");
  });

  it("older adults need 7.5 h and clamp at a 05:00 wake floor", () => {
    const plan = derivePreset("early_bird", 70);
    expect(formatHours(plan.sleepNeed)).toBe("7.5 h");
    expect(minutesToHHMM(plan.wake)).toBe("05:00");
    expect(minutesToHHMM(plan.bed)).toBe("21:30");
    expect(minutesToHHMM(plan.peakStart)).toBe("07:30");
    expect(plan.napStart).toBeNull();
  });

  it("older night owls still wake before nine", () => {
    const plan = derivePreset("night_owl", 70);
    expect(minutesToHHMM(plan.wake)).toBe("07:45");
    expect(minutesToHHMM(plan.bed)).toBe("00:15");
    expect(minutesToHHMM(plan.peakStart)).toBe("15:45");
  });

  it("caffeine cutoff is eight hours before bed, adults only", () => {
    const plan = derivePreset("night_owl", 20);
    expect(minutesToHHMM(plan.caffeineCutoff!)).toBe("17:45");
    expect(minutesToHHMM(plan.windDownStart)).toBe("00:45");
    // 18 is the boundary: 17 gets "avoid", 18 gets a cutoff.
    expect(derivePreset("night_owl", 17).caffeineCutoff).toBeNull();
    expect(derivePreset("night_owl", 18).caffeineCutoff).not.toBeNull();
  });

  it("null age falls back to the adult band and every value snaps to 15 min", () => {
    const plan = derivePreset("early_bird", null);
    expect(lifeStage(null)).toBe("adult");
    expect(isQuarterAligned(plan)).toBe(true);
  });
});

describe("deriveFlexible (Custom)", () => {
  it("has no fixed wake, bed or peak and schedules the whole grid", () => {
    const plan = deriveFlexible(28);
    expect(plan.flexible).toBe(true);
    expect(plan.wake).toBeNull();
    expect(plan.bed).toBeNull();
    expect(plan.peakStart).toBeNull();
    expect(plan.peakEnd).toBeNull();
    expect(plan.caffeineCutoff).toBeNull();
    expect(plan.windDownStart).toBeNull();
    // The whole 24-hour board is schedulable.
    expect(plan.availableStart).toBe(0);
    expect(plan.availableEnd).toBe(24 * 60);
    expect(formatHours(plan.sleepNeed)).toBe("8 h");
  });

  it("keeps age-specific sleep need, the teen nap, and grid alignment", () => {
    const teen = deriveFlexible(16);
    expect(formatHours(teen.sleepNeed)).toBe("9 h");
    expect(teen.napStart).toBe(13 * 60);
    expect(teen.napEnd).toBe(13 * 60 + 20);
    expect(isQuarterAligned(teen)).toBe(true);
    expect(isQuarterAligned(deriveFlexible(28))).toBe(true);
  });
});

describe("formatting", () => {
  it("renders 12-hour clock labels", () => {
    expect(formatClock(0)).toBe("12:00 AM");
    expect(formatClock(8 * 60 + 30)).toBe("8:30 AM");
    expect(formatClock(12 * 60)).toBe("12:00 PM");
    expect(formatClock(22 * 60 + 45)).toBe("10:45 PM");
  });

  it("round-trips HH:MM", () => {
    expect(hhmmToMinutes("23:30")).toBe(1410);
    expect(minutesToHHMM(1410)).toBe("23:30");
    expect(hhmmToMinutes("24:00")).toBeNull();
  });
});

describe("planToSettings", () => {
  it("writes the fixed windows for a preset", () => {
    const plan = derivePreset("night_owl", 20);
    expect(planToSettings("night_owl", 20, plan)).toEqual({
      chronotype: "night_owl",
      age: 20,
      sleepStart: "01:45",
      sleepEnd: "09:45",
      peakStart: "17:45",
      peakEnd: "20:45",
      availableHoursStart: "09:45",
      availableHoursEnd: "23:00",
    });
  });

  it("clears the fixed windows for a flexible plan", () => {
    expect(planToSettings("custom", 28, deriveFlexible(28))).toEqual({
      chronotype: "custom",
      age: 28,
      sleepStart: null,
      sleepEnd: null,
      peakStart: null,
      peakEnd: null,
      availableHoursStart: "00:00",
      availableHoursEnd: "24:00",
    });
  });
});
