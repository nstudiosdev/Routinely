// @ts-expect-error TS2307: vitest resolves at test time (see api-settings.test.ts).
import { describe, it, expect } from "vitest";
import {
  addDaysISO,
  blockCompletion,
  blockEndDate,
  dayOfMonth,
  weekLabel,
  weekStartISO,
} from "./completion.ts";

// Saturday 12 December 2026, 10:01 local.
const SAT = new Date(2026, 11, 12, 10, 1, 0);

describe("week dates", () => {
  it("finds the Sunday of the current week", () => {
    expect(weekStartISO(SAT)).toBe("2026-12-06");
  });

  it("adds days across a month boundary", () => {
    expect(addDaysISO("2026-12-06", 6)).toBe("2026-12-12");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("labels the week and each column date", () => {
    expect(weekLabel("2026-12-06")).toBe("Dec 6 to Dec 12, 2026");
    expect(dayOfMonth("2026-12-06", 0)).toBe(6);
    expect(dayOfMonth("2026-12-06", 6)).toBe(12);
    expect(dayOfMonth("2026-12-31", 1)).toBe(1); // Jan 1, 2027
  });

  it("builds an end Date, including 24:00", () => {
    const end = blockEndDate("2026-12-06", 6, 24 * 60);
    expect(end.getFullYear()).toBe(2026);
    expect(end.getMonth()).toBe(11);
    expect(end.getDate()).toBe(13); // midnight after Saturday
    expect(end.getHours()).toBe(0);
  });
});

describe("blockCompletion", () => {
  const weekStart = "2026-12-06";
  // Saturday is day 6. A 09:00-10:00 block ended before SAT 10:01.
  const pastBlock = { id: "block-1", day: 6, end: 10 * 60 };
  const futureBlock = { id: "block-1", day: 6, end: 11 * 60 };

  it("is green when this occurrence has a submission", () => {
    expect(
      blockCompletion(
        pastBlock,
        [{ blockId: "block-1", day: "2026-12-12" }],
        weekStart,
        SAT,
      ),
    ).toBe("done");
    // A submission for another date does not count.
    expect(
      blockCompletion(
        pastBlock,
        [{ blockId: "block-1", day: "2026-12-05" }],
        weekStart,
        SAT,
      ),
    ).toBe("overdue");
  });

  it("is red when the end has passed with no submission", () => {
    expect(blockCompletion(pastBlock, [], weekStart, SAT)).toBe("overdue");
  });

  it("stays neutral before the block ends", () => {
    expect(blockCompletion(futureBlock, [], weekStart, SAT)).toBeNull();
  });
});
