// @ts-expect-error TS2307: vitest resolves at test time (see api-settings.test.ts).
import { describe, it, expect } from "vitest";
import {
  addDaysISO,
  blockCompletion,
  blockDate,
  blockEndDate,
  columnWeekday,
  dayOfMonth,
  todayISO,
  weekLabel,
} from "./completion.ts";

// Saturday 12 December 2026, 10:01 local.
const SAT = new Date(2026, 11, 12, 10, 1, 0);

describe("rolling window dates", () => {
  it("anchors on today, not on Sunday", () => {
    expect(todayISO(SAT)).toBe("2026-12-12");
  });

  it("adds days across a month boundary", () => {
    expect(addDaysISO("2026-12-12", 6)).toBe("2026-12-18");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("labels the seven-day window and each column date", () => {
    expect(weekLabel("2026-12-12")).toBe("Dec 12 to Dec 18, 2026");
    expect(dayOfMonth("2026-12-12", 0)).toBe(12);
    expect(dayOfMonth("2026-12-12", 6)).toBe(18);
    expect(dayOfMonth("2026-12-31", 1)).toBe(1); // Jan 1, 2027
  });

  it("maps a column offset to its weekday", () => {
    expect(columnWeekday("2026-12-12", 0)).toBe(6); // Saturday
    expect(columnWeekday("2026-12-12", 1)).toBe(0); // Sunday
    expect(columnWeekday("2026-12-12", 6)).toBe(5); // Friday
  });

  it("maps a template weekday to its date in this window", () => {
    // Window starts Saturday; Sunday is tomorrow, not a week ago.
    expect(blockDate("2026-12-12", 0)).toBe("2026-12-13");
    expect(blockDate("2026-12-12", 6)).toBe("2026-12-12");
    expect(blockDate("2026-12-12", 5)).toBe("2026-12-18");
  });

  it("builds an end Date, including 24:00", () => {
    const end = blockEndDate("2026-12-12", 24 * 60);
    expect(end.getFullYear()).toBe(2026);
    expect(end.getMonth()).toBe(11);
    expect(end.getDate()).toBe(13); // midnight after the 12th
    expect(end.getHours()).toBe(0);
  });
});

describe("blockCompletion", () => {
  const windowStart = "2026-12-12"; // Saturday
  // Sunday's 09:00-10:00 block is tomorrow at SAT 10:01.
  const sundayBlock = { id: "block-1", day: 0, end: 10 * 60 };
  // Saturday's 09:00-10:00 block ended before SAT 10:01.
  const saturdayBlock = { id: "block-2", day: 6, end: 10 * 60 };

  it("is green when this occurrence has a submission", () => {
    expect(
      blockCompletion(
        sundayBlock,
        [{ blockId: "block-1", day: "2026-12-13" }],
        windowStart,
        SAT,
      ),
    ).toBe("done");
    // A submission for another date does not count.
    expect(
      blockCompletion(
        saturdayBlock,
        [{ blockId: "block-2", day: "2026-12-05" }],
        windowStart,
        SAT,
      ),
    ).toBe("overdue");
  });

  it("is red when the end has passed with no submission", () => {
    expect(blockCompletion(saturdayBlock, [], windowStart, SAT)).toBe(
      "overdue",
    );
  });

  it("stays neutral for a block later in the window", () => {
    expect(blockCompletion(sundayBlock, [], windowStart, SAT)).toBeNull();
  });
});
