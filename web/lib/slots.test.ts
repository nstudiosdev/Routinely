// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect } from "vitest";
import {
  DAY_BOUNDS,
  DAY_LABELS,
  WEEK_COLUMN_ORDER,
  clampResize,
  clampToDay,
  formatDuration,
  formatDurationCompact,
  slotKey,
  snap15,
} from "./slots.ts";

describe("slots", () => {
  it("snap15 snaps up to the next quarter hour", () => {
    expect(snap15(607)).toBe(615);
    expect(snap15(600)).toBe(600);
    expect(snap15(420)).toBe(420);
  });

  it("DAY_BOUNDS pins the 07:00-23:00 grid window", () => {
    expect(DAY_BOUNDS).toEqual([420, 1380]);
  });

  it("clampToDay respects 420/1380", () => {
    expect(clampToDay(300, 60)).toBe(420);
    expect(clampToDay(1370, 60)).toBe(1320);
    expect(clampToDay(600, 60)).toBe(600);
  });

  it("slotKey formats grid occupancy keys as col:minutes", () => {
    expect(slotKey(1, 600)).toBe("1:600");
    expect(slotKey(0, 615)).toBe("0:615");
  });

  it("day labels start Sunday (0 = Sunday, worker validate/rules.ts)", () => {
    expect(DAY_LABELS[0]).toBe("Sunday");
    expect(DAY_LABELS).toEqual([
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ]);
  });

  it("column order copies the mockup header row verbatim (Mon..Sun)", () => {
    expect(WEEK_COLUMN_ORDER.map((day) => DAY_LABELS[day].slice(0, 3))).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
  });

  it("start-edge resize clamp yields the first free quarter past an occupant", () => {
    // Occupant 10:00-11:00; the block currently starts 11:00; a 09:45 start
    // grows into the occupant, so the edge retreats to 660 (11:00).
    expect(
      clampResize("start", 585, [{ start: 600, end: 660 }], { start: 660, end: 720 }),
    ).toBe(660);
  });

  it("end-edge resize clamp stops at the occupant quarter", () => {
    // Block 10:00-11:00; occupant 11:00-12:00; an 11:45 end grows into the
    // occupant, so the edge retreats to 660 (11:00).
    expect(
      clampResize("end", 705, [{ start: 660, end: 720 }], { start: 600, end: 660 }),
    ).toBe(660);
  });
});

describe("formatDuration", () => {
  it("shows hours and minutes, never decimal hours", () => {
    expect(formatDuration(80)).toBe("1 h 20 min");
    expect(formatDuration(62)).toBe("1 h 2 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDurationCompact(1290)).toBe("21h30");
    expect(formatDurationCompact(120)).toBe("2h");
    expect(formatDurationCompact(45)).toBe("45m");
  });
});

describe("window-aware clamps", () => {
  const lateWake = { start: 9 * 60 + 45, end: 23 * 60 };
  const fullDay = { start: 0, end: 24 * 60 };

  it("a fixed preset keeps drags out of sleep time", () => {
    expect(clampToDay(7 * 60, 60, lateWake)).toBe(9 * 60 + 45);
  });

  it("Custom allows any time on the board", () => {
    expect(clampToDay(2 * 60, 60, fullDay)).toBe(2 * 60);
  });
});