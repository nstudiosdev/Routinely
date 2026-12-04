import { type D1Migration, applyD1Migrations, env } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import {
  type DocFact,
  type Task,
  type TaskDraft,
  deleteTask,
  getDocsForTasks,
  getTask,
  insertDocumentFact,
  insertReplanFeedback,
  insertRoutine,
  insertTask,
  listTasks,
  patchTask,
  setRoutineStatus,
} from "../src/db/queries";

// Migrations are read in Node (vitest.config.ts) and injected as a test-only
// binding, because tests run inside the Workers runtime where the plugin
// package cannot load.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const dbEnv = env as unknown as TestEnv;

// Apply the migrations to the test D1 database before any test.
beforeAll(async () => {
  await applyD1Migrations(dbEnv.DB, dbEnv.TEST_MIGRATIONS);
});

// The test isolate keeps its D1 storage between tests, so reset the tables the
// assertions below count over.
beforeEach(async () => {
  await dbEnv.DB.batch([
    dbEnv.DB.prepare("DELETE FROM replan_feedback"),
    dbEnv.DB.prepare("DELETE FROM schedule_blocks"),
    dbEnv.DB.prepare("DELETE FROM task_documents"),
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

describe("tasks query layer", () => {
  it("round-trips every task field through insertTask/listTasks", async () => {
    const inserted = await insertTask(dbEnv, draft);
    const tasks = await listTasks(dbEnv);
    expect(tasks).toHaveLength(1);

    const task: Task = tasks[0];
    expect(task).toEqual({
      id: inserted.id,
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
      createdAt: inserted.createdAt,
    });
    expect(typeof task.id).toBe("string");
    expect(typeof task.createdAt).toBe("string");
  });

  it("returns the task from getTask and null for unknown ids", async () => {
    const inserted = await insertTask(dbEnv, draft);
    expect(await getTask(dbEnv, inserted.id)).toEqual(inserted);
    expect(await getTask(dbEnv, "no-such-id")).toBeNull();
  });

  it("patchTask changes only the patched fields", async () => {
    const inserted = await insertTask(dbEnv, draft);
    const patched = await patchTask(dbEnv, inserted.id, { weight: 3 });

    expect(patched.weight).toBe(3);
    expect(patched).toEqual({ ...inserted, weight: 3 });
  });

  it("deleteTask removes the task", async () => {
    const inserted = await insertTask(dbEnv, draft);
    await deleteTask(dbEnv, inserted.id);

    expect(await getTask(dbEnv, inserted.id)).toBeNull();
    expect(await listTasks(dbEnv)).toHaveLength(0);
  });

  it("round-trips nullable fields as null", async () => {
    const minimal: TaskDraft = {
      title: "Read a novel",
      description: "",
      type: "hobby",
      source: "manual",
      weight: null,
      estHoursPerWeek: 2,
      estMinutesPerDay: 20,
      deadline: null,
      acceptanceCriteria: null,
      proofType: null,
      verificationMode: "acknowledge",
    };
    const inserted = await insertTask(dbEnv, minimal);
    expect(await getTask(dbEnv, inserted.id)).toEqual(inserted);
    expect(inserted.weight).toBeNull();
    expect(inserted.deadline).toBeNull();
    expect(inserted.acceptanceCriteria).toBeNull();
    expect(inserted.proofType).toBeNull();
  });
});

describe("routines, documents and replan feedback", () => {
  it("insertRoutine assigns monotonic versions and setRoutineStatus updates", async () => {
    const first = await insertRoutine(dbEnv, {
      generatedFrom: { source: "test" },
    });
    const second = await insertRoutine(dbEnv, {
      generatedFrom: { source: "test" },
      status: "draft",
    });

    expect(first.version).toBe(1);
    expect(second.version).toBe(2);
    expect(first.status).toBe("draft");
    expect(first.generatedFrom).toEqual({ source: "test" });

    await setRoutineStatus(dbEnv, first.id, "active");
    await setRoutineStatus(dbEnv, first.id, "superseded");

    const row = await dbEnv.DB.prepare(
      "SELECT status FROM routines WHERE id = ?",
    )
      .bind(first.id)
      .first<{ status: string }>();
    expect(row?.status).toBe("superseded");
  });

  it("insertDocumentFact/getDocsForTasks round-trip per-task facts", async () => {
    const taskA = await insertTask(dbEnv, draft);
    const taskB = await insertTask(dbEnv, draft);
    const doc: DocFact = {
      id: "doc-syllabus-1",
      taskId: taskA.id,
      r2Key: "docs/syllabus.pdf.txt",
      filename: "syllabus.pdf",
      summary: "Weekly labs due every Friday",
      facts: { weight: 3, hours: 4, deadlines: ["2026-12-20"], topics: ["labs"] },
    };
    await insertDocumentFact(dbEnv, doc);

    expect(await getDocsForTasks(dbEnv, [taskA.id, taskB.id])).toEqual([doc]);
    expect(await getDocsForTasks(dbEnv, [])).toEqual([]);
  });

  it("insertReplanFeedback stores block feedback", async () => {
    const routine = await insertRoutine(dbEnv, { generatedFrom: {} });
    const task = await insertTask(dbEnv, draft);
    const blockId = crypto.randomUUID();
    await dbEnv.DB.prepare(
      `INSERT INTO schedule_blocks (id, routine_id, task_id, day_of_week, start_time, end_time, kind)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(blockId, routine.id, task.id, 1, "09:00", "10:30", "flexible")
      .run();

    await insertReplanFeedback(dbEnv, {
      blockId,
      reason: "Block overlaps my commute",
    });

    const rows = await dbEnv.DB.prepare(
      "SELECT block_id, reason FROM replan_feedback WHERE block_id = ?",
    )
      .bind(blockId)
      .all<{ block_id: string; reason: string }>();
    expect(rows.results).toEqual([
      { block_id: blockId, reason: "Block overlaps my commute" },
    ]);
  });
});
