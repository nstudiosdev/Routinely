// @ts-expect-error TS2307: vitest resolves at test time (see api-settings.test.ts).
import { describe, it, expect } from "vitest";
import {
  addDaysISO,
  blockCompletion,
  blockEndDate,
  weekStartISO,
} from "./completion.ts";

// Saturday 12 December 2026, 10:01 local.
const SAT = new Date(2026, 11, 12, 10, 1, 0);

describe("weekStartISO", () => {
  it("returns the Sunday of the current week", () => {
    expect(weekStartISO(SAT)).toBe("2026-12-06");
  });

  it("adds days across a month boundary", () => {
    expect(addDaysISO("2026-12-06", 6)).toBe("2026-12-12");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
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
  // Saturday is day 6. A 09:00-10:00 block ended before SAT 10:00.
  const pastBlock = { taskId: "task-1", day: 6, end: 10 * 60 };
  const futureBlock = { taskId: "task-1", day: 6, end: 11 * 60 };

  it("is neutral without a task or without milestones", () => {
    expect(
      blockCompletion({ ...pastBlock, taskId: null }, [], weekStart, SAT),
    ).toBeNull();
    expect(blockCompletion(pastBlock, [], weekStart, SAT)).toBeNull();
    // A milestone for another day does not count.
    expect(
      blockCompletion(
        pastBlock,
        [{ taskId: "task-1", day: "2026-12-05", done: false }],
        weekStart,
        SAT,
      ),
    ).toBeNull();
  });

  it("is green when every milestone of that task/day is done", () => {
    expect(
      blockCompletion(
        pastBlock,
        [
          { taskId: "task-1", day: "2026-12-12", done: true },
          { taskId: "task-1", day: "2026-12-12", done: true },
        ],
        weekStart,
        SAT,
      ),
    ).toBe("done");
  });

  it("is red when the end has passed and something is still open", () => {
    expect(
      blockCompletion(
        pastBlock,
        [
          { taskId: "task-1", day: "2026-12-12", done: true },
          { taskId: "task-1", day: "2026-12-12", done: false },
        ],
        weekStart,
        SAT,
      ),
    ).toBe("overdue");
  });

  it("stays neutral before the block ends", () => {
    expect(
      blockCompletion(
        futureBlock,
        [{ taskId: "task-1", day: "2026-12-12", done: false }],
        weekStart,
        SAT,
      ),
    ).toBeNull();
  });
});
