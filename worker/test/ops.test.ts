import { type D1Migration, applyD1Migrations, env } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import { moveBlock, resizeBlock, setBlock } from "../src/ai/ops";
import { HttpError } from "../src/middleware/auth";
import {
  type NewScheduleBlock,
  type TaskDraft,
  insertFixedEvent,
  insertRoutine,
  insertScheduleBlocks,
  insertTask,
} from "../src/db/queries";

// Migrations are read in Node (vitest.config.ts) and injected as a test-only
// binding, because tests run inside the Workers runtime where the plugin
// package cannot load.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const dbEnv = env as unknown as TestEnv;

beforeAll(async () => {
  await applyD1Migrations(dbEnv.DB, dbEnv.TEST_MIGRATIONS);
});

// The test isolate keeps its D1 storage between tests, so reset every table
// the fixture below seeds over.
beforeEach(async () => {
  await dbEnv.DB.batch([
    dbEnv.DB.prepare("DELETE FROM replan_feedback"),
    dbEnv.DB.prepare("DELETE FROM schedule_blocks"),
    dbEnv.DB.prepare("DELETE FROM task_documents"),
    dbEnv.DB.prepare("DELETE FROM fixed_events"),
    dbEnv.DB.prepare("DELETE FROM routines"),
    dbEnv.DB.prepare("DELETE FROM tasks"),
  ]);
});

const draft: TaskDraft = {
  title: "Finish compiler assignment",
  description: "Implement the type checker and submit the report",
  type: "obligation",
  source: "education",
  weight: 4,
  estHoursPerWeek: 6,
  estMinutesPerDay: 45,
  deadline: "2026-12-20T23:59:00.000Z",
  acceptanceCriteria: "All unit tests pass and the report is submitted",
  proofType: "test_output",
  verificationMode: "full",
};

// Fixture ids (plan Task 7): routine with blocks (Mon 10:00–12:00) and a
// fixed event (Mon 08:00–09:30 + buffers). Day numbers follow the ONE source
// of truth in validate/rules.ts: 0 = Sunday … 6 = Saturday, so Monday = 1.
const A = "blk-a"; // Mon 10:00–12:00 — the block under test
const B = "blk-b"; // Mon 13:00–14:00 — neighbour to A's right
const C = "blk-c"; // Mon 07:00–07:30 — sits left of the fixed event
const E = "blk-e"; // Tue 10:00–10:30 — isolated day for bounds tests

/**
 * The plan's fixture: a routine whose blocks include Mon 10:00–12:00, plus a
 * recurring fixed event Mon 08:00–09:30 with 15-minute buffers on both sides
 * (effective span 07:45–09:45 on Mondays).
 */
async function seedFixture(): Promise<void> {
  const task = await insertTask(dbEnv, draft);
  const routine = await insertRoutine(dbEnv, { generatedFrom: { source: "ops-test" } });
  const blocks: NewScheduleBlock[] = [
    { id: C, taskId: task.id, day: 1, start: "07:00", end: "07:30", kind: "flexible" },
    { id: A, taskId: task.id, day: 1, start: "10:00", end: "12:00", kind: "flexible" },
    { id: B, taskId: task.id, day: 1, start: "13:00", end: "14:00", kind: "flexible" },
    { id: E, taskId: task.id, day: 2, start: "10:00", end: "10:30", kind: "flexible" },
  ];
  await insertScheduleBlocks(dbEnv, routine.id, blocks);
  await insertFixedEvent(dbEnv, {
    title: "Commute",
    recurRule: "FREQ=WEEKLY;BYDAY=MO",
    startTime: "08:00",
    durationMinutes: 90,
    bufferBeforeMinutes: 15,
    bufferAfterMinutes: 15,
  });
}

/** Re-reads a block's row straight from D1 (the "row actually updated" probe). */
async function readBlock(
  id: string,
): Promise<{ day_of_week: number; start_time: string; end_time: string } | null> {
  return dbEnv.DB.prepare(
    "SELECT day_of_week, start_time, end_time FROM schedule_blocks WHERE id = ?",
  )
    .bind(id)
    .first<{ day_of_week: number; start_time: string; end_time: string }>();
}

describe("moveBlock — deterministic placement rules", () => {
  it("snaps the target start up to the 15-minute grid (10:07 → 10:15)", async () => {
    await seedFixture();

    const placement = await moveBlock(dbEnv, A, 1, 607);

    expect(placement).toEqual({ day: 1, startMinutes: 615 });
  });

  it("pushes a drop on an occupied range to the first free quarter (exact startMinutes)", async () => {
    await seedFixture();

    // 13:00 is block B's start → the drop must slide past B to 14:00.
    const placement = await moveBlock(dbEnv, A, 1, 780);

    expect(placement).toEqual({ day: 1, startMinutes: 840 });
  });

  it("wraps to the next day scanned from 07:00 when the span exceeds 23:00", async () => {
    await seedFixture();

    // Brief pin: day 5 23:00 + 120-min span fits nowhere on day 5 → wrap to
    // day 6 and scan from 07:00 (07:00 is free on day 6).
    const placement = await moveBlock(dbEnv, A, 5, 1380);

    expect(placement).toEqual({ day: 6, startMinutes: 420 });
  });

  it("persists the final placement (re-read from D1)", async () => {
    await seedFixture();

    const placement = await moveBlock(dbEnv, A, 1, 540);

    // 09:00 collides with the buffered fixed event (07:45–09:45) → pushed to
    // the first free quarter, 09:45.
    expect(placement).toEqual({ day: 1, startMinutes: 585 });
    expect(await readBlock(A)).toEqual({
      day_of_week: 1,
      start_time: "09:45",
      end_time: "11:45",
    });
  });

  it("throws 422 'no open slot this week' only after scanning every day to day 6", async () => {
    const task = await insertTask(dbEnv, draft);
    const routine = await insertRoutine(dbEnv, { generatedFrom: { source: "ops-test" } });
    const blocks: NewScheduleBlock[] = [];
    for (let day = 0; day <= 6; day++) {
      blocks.push({
        id: `full-${day}`,
        taskId: task.id,
        day,
        start: "07:00",
        end: "23:00",
        kind: "flexible",
      });
    }
    blocks.push({ id: "blk-moving", taskId: task.id, day: 1, start: "10:00", end: "12:00", kind: "flexible" });
    await insertScheduleBlocks(dbEnv, routine.id, blocks);

    const error = await moveBlock(dbEnv, "blk-moving", 0, 420).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpError);
    expect((error as HttpError).status).toBe(422);
    expect((error as HttpError).message).toBe("no open slot this week");
    // Failed move must not have touched the row.
    expect(await readBlock("blk-moving")).toEqual({
      day_of_week: 1,
      start_time: "10:00",
      end_time: "12:00",
    });
  });
});

describe("resizeBlock — deterministic resize rules", () => {
  it("grows the end by 15 minutes when the next quarter is free", async () => {
    await seedFixture();

    const placement = await resizeBlock(dbEnv, A, undefined, 735);

    expect(placement).toEqual({ day: 1, startMinutes: 600 });
    expect(await readBlock(A)).toEqual({
      day_of_week: 1,
      start_time: "10:00",
      end_time: "12:15",
    });
  });

  it("clamps end growth at the buffered fixed event", async () => {
    await seedFixture();

    // C ends 07:30; the fixed event's buffered span starts 07:45 → the end
    // may grow to 07:45 but never into the event.
    const placement = await resizeBlock(dbEnv, C, undefined, 600);

    expect(placement).toEqual({ day: 1, startMinutes: 420 });
    expect(await readBlock(C)).toEqual({
      day_of_week: 1,
      start_time: "07:00",
      end_time: "07:45",
    });
  });

  it("clamps start growth at the neighbouring block", async () => {
    await seedFixture();

    // B starts 13:00; growing its start left must stop at block A's end
    // (12:00), never overlapping the neighbour.
    const placement = await resizeBlock(dbEnv, B, 700, undefined);

    expect(placement).toEqual({ day: 1, startMinutes: 720 });
    expect(await readBlock(B)).toEqual({
      day_of_week: 1,
      start_time: "12:00",
      end_time: "14:00",
    });
  });

  it("enforces the 15-minute minimum duration (end < start + 15 → 15)", async () => {
    await seedFixture();

    const placement = await resizeBlock(dbEnv, A, undefined, 600);

    expect(placement).toEqual({ day: 1, startMinutes: 600 });
    expect(await readBlock(A)).toEqual({
      day_of_week: 1,
      start_time: "10:00",
      end_time: "10:15",
    });
  });

  it("clamps both bounds into 07:00–23:00 (23:30 → 23:00, 05:00 → 07:00)", async () => {
    await seedFixture();

    const placement = await resizeBlock(dbEnv, E, 300, 1410);

    expect(placement).toEqual({ day: 2, startMinutes: 420 });
    expect(await readBlock(E)).toEqual({
      day_of_week: 2,
      start_time: "07:00",
      end_time: "23:00",
    });
  });
});

describe("per-user window (presets vs Custom)", () => {
  const fullDay = { start: 0, end: 24 * 60 };
  const lateWake = { start: 9 * 60 + 45, end: 23 * 60 };

  it("a fixed preset clamps a move into its waking window", async () => {
    await seedFixture();
    const placement = await moveBlock(dbEnv, A, 1, 7 * 60, lateWake);
    // 09:45 is the first free slot at/after the window start.
    expect(placement).toEqual({ day: 1, startMinutes: 9 * 60 + 45 });
  });

  it("Custom opens overnight placement (02:00)", async () => {
    await seedFixture();
    const placement = await moveBlock(dbEnv, E, 2, 2 * 60, fullDay);
    expect(placement).toEqual({ day: 2, startMinutes: 120 });
  });

  it("setBlock keeps exact minutes (10:02 to 11:04)", async () => {
    await seedFixture();
    const placement = await setBlock(dbEnv, A, 1, 10 * 60 + 2, 11 * 60 + 4, fullDay);
    expect(placement).toEqual({ day: 1, startMinutes: 602, endMinutes: 664 });
    expect(await readBlock(A)).toEqual({
      day_of_week: 1,
      start_time: "10:02",
      end_time: "11:04",
    });
  });

  it("setBlock rejects the sleep window and overlaps with 422", async () => {
    await seedFixture();
    await expect(
      setBlock(dbEnv, A, 1, 7 * 60, 8 * 60, lateWake),
    ).rejects.toMatchObject({ status: 422 });
    // B is Mon 13:00-14:00.
    await expect(
      setBlock(dbEnv, A, 1, 13 * 60 + 30, 14 * 60 + 30, fullDay),
    ).rejects.toMatchObject({ status: 422 });
  });
});