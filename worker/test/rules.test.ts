import { describe, expect, it } from "vitest";
import type { Task } from "../src/db/queries";
import {
  type FixedEvent,
  type ScheduleBlock,
  type UserSettings,
  validateRoutine,
} from "../src/validate/rules";

// Fixtures ------------------------------------------------------------------

const SETTINGS: UserSettings = {
  availableHoursStart: "07:00",
  availableHoursEnd: "23:00", // 16h = 960 minutes
};

function block(
  id: string,
  day: number,
  start: string,
  end: string,
  opts: { taskId?: string | null; kind?: "fixed" | "flexible" } = {},
): ScheduleBlock {
  return {
    id,
    taskId: opts.taskId === undefined ? "t1" : opts.taskId,
    day,
    start,
    end,
    kind: opts.kind ?? "flexible",
  };
}

function task(id: string, deadline: string | null): Task {
  return {
    id,
    title: `Task ${id}`,
    description: "",
    type: "obligation",
    source: "manual",
    weight: null,
    estHoursPerWeek: 2,
    estMinutesPerDay: 30,
    deadline,
    acceptanceCriteria: null,
    proofType: null,
    verificationMode: "full",
    createdAt: "2026-12-01T00:00:00.000Z",
  };
}

// 2026-12-10 is a Thursday (weekday 4, 0=Sunday — JS Date convention).
const THURSDAY_DEADLINE = "2026-12-10T23:59:00.000Z";

// Tests ---------------------------------------------------------------------

describe("validateRoutine", () => {
  it("empty input → []", () => {
    expect(validateRoutine([], [], [], SETTINGS)).toEqual([]);
  });

  it("happy path: non-overlapping blocks in window, tasks with feasible deadlines → []", () => {
    const blocks = [
      block("b1", 1, "09:00", "10:00"),
      block("b2", 1, "10:30", "11:30"),
      block("b3", 3, "14:00", "15:00"),
    ];
    const fixed: FixedEvent[] = [
      {
        id: "fe1",
        title: "Class",
        days: [1],
        start: "13:00",
        durationMinutes: 60,
        bufferBeforeMinutes: 15,
        bufferAfterMinutes: 0,
      },
    ];
    const tasks = [task("t1", THURSDAY_DEADLINE)];

    expect(validateRoutine(blocks, fixed, tasks, SETTINGS)).toEqual([]);
  });

  // overlap -----------------------------------------------------------------

  it("overlap: two blocks 09:00–10:00 & 09:30–11:00 day 1 → exactly one violation naming the second block", () => {
    const blocks = [block("b1", 1, "09:00", "10:00"), block("b2", 1, "09:30", "11:00")];

    const violations = validateRoutine(blocks, [], [task("t1", null)], SETTINGS);

    expect(violations).toEqual([
      {
        rule: "overlap",
        blockId: "b2",
        message: expect.stringContaining("day 1"),
      },
    ]);
  });

  it("overlap: same times on different days → []", () => {
    const blocks = [block("b1", 1, "09:00", "10:00"), block("b2", 2, "09:00", "10:00")];

    expect(validateRoutine(blocks, [], [task("t1", null)], SETTINGS)).toEqual([]);
  });

  it("overlap: adjacent blocks (end == next start) → []", () => {
    const blocks = [block("b1", 1, "09:00", "10:00"), block("b2", 1, "10:00", "11:00")];

    expect(validateRoutine(blocks, [], [task("t1", null)], SETTINGS)).toEqual([]);
  });

  it("overlap: only flexible–flexible pairs are checked (fixed-kind blocks are anchors)", () => {
    const blocks = [
      block("b1", 1, "09:00", "10:00", { kind: "fixed" }),
      block("b2", 1, "09:30", "11:00", { kind: "fixed" }),
      block("b3", 2, "09:00", "10:00", { kind: "fixed" }),
      block("b4", 2, "09:30", "11:00"),
    ];

    expect(validateRoutine(blocks, [], [task("t1", null)], SETTINGS)).toEqual([]);
  });

  // fixed_collision ---------------------------------------------------------

  it("fixed_collision: block intersecting a fixed event including its buffers → violation", () => {
    const fixed: FixedEvent[] = [
      {
        id: "fe1",
        title: "Class",
        days: [1],
        start: "09:00",
        durationMinutes: 60,
        bufferBeforeMinutes: 15,
        bufferAfterMinutes: 10,
      },
    ]; // effective window 08:45–10:10 on day 1
    const blocks = [block("b1", 1, "08:50", "09:10")];

    const violations = validateRoutine(blocks, fixed, [task("t1", null)], SETTINGS);

    expect(violations).toEqual([
      {
        rule: "fixed_collision",
        blockId: "b1",
        message: expect.stringContaining("Class"),
      },
    ]);
  });

  it("fixed_collision: touching the buffer edge or on a non-matching day → []", () => {
    const fixed: FixedEvent[] = [
      {
        id: "fe1",
        title: "Class",
        days: [1],
        start: "09:00",
        durationMinutes: 60,
        bufferBeforeMinutes: 15,
        bufferAfterMinutes: 10,
      },
    ]; // effective window 08:45–10:10 on day 1
    const blocks = [
      block("b1", 1, "08:00", "08:45"), // ends exactly at buffered start
      block("b2", 1, "10:10", "11:00"), // starts exactly at buffered end
      block("b3", 2, "09:00", "09:30"), // same clock time, different day
    ];

    expect(validateRoutine(blocks, fixed, [task("t1", null)], SETTINGS)).toEqual([]);
  });

  // capacity ----------------------------------------------------------------

  it("capacity: 07:00–23:00 window with 17h of blocks → capacity violation on the block that exceeds", () => {
    // 06:00–13:00 (7h) + 13:00–23:00 (10h) = 17h = 1020 min > 960 min window.
    const blocks = [block("b1", 1, "06:00", "13:00"), block("b2", 1, "13:00", "23:00")];

    const violations = validateRoutine(blocks, [], [task("t1", null)], SETTINGS);

    expect(violations).toEqual([
      {
        rule: "capacity",
        blockId: "b2",
        message: expect.stringContaining("exceeds"),
      },
    ]);
  });

  it("capacity: fixed events shrink the window; exactly-at-capacity passes, one minute over fails", () => {
    const fixed: FixedEvent[] = [
      {
        id: "fe1",
        title: "Shift",
        days: [1],
        start: "12:00",
        durationMinutes: 120,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
      },
    ];
    // Window 960 − 120 fixed = 840 min capacity on day 1.
    const atCapacity = [
      block("b1", 1, "07:00", "12:00"), // 300 min
      block("b2", 1, "14:00", "23:00"), // 540 min → total 840, not exceeding
    ];
    expect(validateRoutine(atCapacity, fixed, [task("t1", null)], SETTINGS)).toEqual([]);

    const overCapacity = [
      block("b1", 1, "06:00", "07:00"), // 60 min
      block("b2", 1, "07:00", "12:00"), // 300 min → 360
      block("b3", 1, "14:00", "23:00"), // 540 min → 900 > 840
    ];
    expect(validateRoutine(overCapacity, fixed, [task("t1", null)], SETTINGS)).toEqual([
      {
        rule: "capacity",
        blockId: "b3",
        message: expect.stringContaining("exceeds"),
      },
    ]);
  });

  // deadline ----------------------------------------------------------------

  it("deadline: block scheduled after the deadline's weekday → violation", () => {
    const tasks = [task("t1", THURSDAY_DEADLINE)]; // Thursday = weekday 4
    const blocks = [block("b1", 5, "10:00", "11:00")]; // Friday = weekday 5

    const violations = validateRoutine(blocks, [], tasks, SETTINGS);

    expect(violations).toEqual([
      {
        rule: "deadline",
        blockId: "b1",
        message: expect.stringContaining("2026-12-10"),
      },
    ]);
  });

  it("deadline: block on or before the deadline's weekday → []", () => {
    const tasks = [task("t1", THURSDAY_DEADLINE)]; // Thursday = weekday 4
    const blocks = [
      block("b1", 4, "10:00", "11:00"), // Thursday itself
      block("b2", 0, "10:00", "11:00"), // Sunday, earlier in the week
      block("b3", 3, "10:00", "11:00"), // Wednesday
    ];

    expect(validateRoutine(blocks, [], tasks, SETTINGS)).toEqual([]);
  });

  it("deadline: task without a deadline never violates", () => {
    const tasks = [task("t1", null)];
    const blocks = [block("b1", 6, "10:00", "11:00")];

    expect(validateRoutine(blocks, [], tasks, SETTINGS)).toEqual([]);
  });

  // orphan ------------------------------------------------------------------

  it("orphan: block whose task_id no longer exists → violation", () => {
    const blocks = [block("b1", 1, "09:00", "10:00", { taskId: "ghost" })];

    const violations = validateRoutine(blocks, [], [task("t1", null)], SETTINGS);

    expect(violations).toEqual([
      {
        rule: "orphan",
        blockId: "b1",
        message: expect.stringContaining("ghost"),
      },
    ]);
  });

  it("orphan: block with no task assigned → violation", () => {
    const blocks = [block("b1", 1, "09:00", "10:00", { taskId: null })];

    const violations = validateRoutine(blocks, [], [task("t1", null)], SETTINGS);

    expect(violations).toEqual([
      {
        rule: "orphan",
        blockId: "b1",
        message: expect.stringContaining("no task"),
      },
    ]);
  });

  // robustness ---------------------------------------------------------------

  it("invalid available-hours window → capacity skipped, other rules still fire", () => {
    const settings: UserSettings = { availableHoursStart: "", availableHoursEnd: "" };
    const blocks = [block("b1", 1, "09:00", "10:00"), block("b2", 1, "09:30", "11:00")];

    const violations = validateRoutine(blocks, [], [task("t1", null)], settings);

    expect(violations.map((v) => v.rule)).toEqual(["overlap"]);
  });
});
