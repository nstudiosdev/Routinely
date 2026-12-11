// @ts-expect-error TS2307: vitest resolves at test time (see api-settings.test.ts).
import { describe, it, expect } from "vitest";
import {
  deriveCustom,
  derivePreset,
  formatClock,
  hhmmToMinutes,
  isQuarterAligned,
  minutesToHHMM,
  planToSettings,
} from "./chronotype.ts";

// The preset math is the only thing a user cannot eyeball: a wrong bed time
// silently eats sleep for a whole week. These pin the research-backed bands.

describe("derivePreset", () => {
  it("adult early bird wakes at 06:00, sleeps 8 h, peaks mid-morning", () => {
    const plan = derivePreset("early_bird", 30);
    expect(minutesToHHMM(plan.wake)).toBe("06:00");
    expect(minutesToHHMM(plan.bed)).toBe("22:00");
    expect(minutesToHHMM(plan.peakStart)).toBe("08:30");
    expect(minutesToHHMM(plan.peakEnd)).toBe("11:30");
    // Schedulable window stays inside the worker's 07:00-23:00 grid.
    expect(minutesToHHMM(plan.availableStart)).toBe("07:00");
    expect(minutesToHHMM(plan.availableEnd)).toBe("22:00");
  });

  it("adult night owl wakes late, sleeps after midnight, peaks in the evening", () => {
    const plan = derivePreset("night_owl", 30);
    expect(minutesToHHMM(plan.wake)).toBe("08:30");
    expect(minutesToHHMM(plan.bed)).toBe("00:30");
    expect(minutesToHHMM(plan.peakStart)).toBe("17:00");
    expect(minutesToHHMM(plan.peakEnd)).toBe("21:30");
    // A post-midnight bedtime still ends the window at the grid edge.
    expect(minutesToHHMM(plan.availableStart)).toBe("08:30");
    expect(minutesToHHMM(plan.availableEnd)).toBe("23:00");
  });

  it("teenagers shift later and get more sleep than adults", () => {
    const adult = derivePreset("night_owl", 30);
    const teen = derivePreset("night_owl", 16);
    expect(teen.wake).toBeGreaterThan(adult.wake);
    // 8.5 h teen sleep need: wake 09:00, bed 00:30.
    expect(minutesToHHMM(teen.wake)).toBe("09:00");
    expect(minutesToHHMM(teen.bed)).toBe("00:30");
  });

  it("65+ wakes earlier and needs less sleep than an adult", () => {
    const adult = derivePreset("early_bird", 30);
    const senior = derivePreset("early_bird", 70);
    expect(senior.wake).toBeLessThan(adult.wake);
    expect(minutesToHHMM(senior.wake)).toBe("05:30");
    expect(minutesToHHMM(senior.bed)).toBe("22:00"); // 7.5 h
  });

  it("null age falls back to the adult band and every value snaps to 15 min", () => {
    const plan = derivePreset("early_bird", null);
    expect(minutesToHHMM(plan.wake)).toBe("06:00");
    expect(isQuarterAligned(plan)).toBe(true);
  });
});

describe("deriveCustom", () => {
  it("uses the user's sleep edges and clamps the schedulable window", () => {
    const plan = deriveCustom("23:30", "08:00");
    expect(plan).not.toBeNull();
    expect(minutesToHHMM(plan!.wake)).toBe("08:00");
    expect(minutesToHHMM(plan!.bed)).toBe("23:30");
    expect(minutesToHHMM(plan!.availableStart)).toBe("08:00");
    expect(minutesToHHMM(plan!.availableEnd)).toBe("23:00");
  });

  it("rejects a malformed time or a zero-length sleep window", () => {
    expect(deriveCustom("8:00", "07:00")).toBeNull();
    expect(deriveCustom("07:00", "07:00")).toBeNull();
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
  it("writes the keys the settings endpoint stores", () => {
    const plan = derivePreset("night_owl", 30);
    expect(planToSettings("night_owl", 30, plan)).toEqual({
      chronotype: "night_owl",
      age: 30,
      sleepStart: "00:30",
      sleepEnd: "08:30",
      peakStart: "17:00",
      peakEnd: "21:30",
      availableHoursStart: "08:30",
      availableHoursEnd: "23:00",
    });
  });
});
