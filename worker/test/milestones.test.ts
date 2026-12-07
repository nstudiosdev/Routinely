import { type D1Migration, applyD1Migrations, env } from "cloudflare:test";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import {
  countMilestonesForDay,
  getMilestone,
  insertMilestone,
  insertMilestoneDocument,
  listMilestoneDocuments,
  listMilestonesForDay,
  setMilestoneDone,
} from "../src/db/queries";

// Migrations are read in Node (vitest.config.ts) and injected as a test-only
// binding, because tests run inside the Workers runtime where the plugin
// package cannot load.
type TestEnv = Env & { TEST_MIGRATIONS: D1Migration[] };
const dbEnv = env as unknown as TestEnv;

beforeAll(async () => {
  await applyD1Migrations(dbEnv.DB, dbEnv.TEST_MIGRATIONS);
});

// The test isolate keeps its D1 storage between tests, so reset the tables
// the assertions below count over.
beforeEach(async () => {
  await dbEnv.DB.batch([
    dbEnv.DB.prepare("DELETE FROM milestone_documents"),
    dbEnv.DB.prepare("DELETE FROM milestones"),
  ]);
});

const newMilestone = {
  taskId: null,
  day: "2026-12-07",
  title: "Submit the compiler assignment",
  dueTime: "12:00",
  source: "from acceptance criteria",
};

describe("milestones query layer", () => {
  it("inserts a milestone and lists/counts it only for its own day", async () => {
    const inserted = await insertMilestone(dbEnv, newMilestone);

    expect(inserted.done).toBe(false);
    expect(typeof inserted.id).toBe("string");
    expect(typeof inserted.createdAt).toBe("string");

    const forDay = await listMilestonesForDay(dbEnv, "2026-12-07");
    expect(forDay).toEqual([inserted]);
    expect(await countMilestonesForDay(dbEnv, "2026-12-07")).toBe(1);

    expect(await listMilestonesForDay(dbEnv, "2026-12-08")).toEqual([]);
    expect(await countMilestonesForDay(dbEnv, "2026-12-08")).toBe(0);
  });

  it("setMilestoneDone persists across a fresh read", async () => {
    const inserted = await insertMilestone(dbEnv, newMilestone);
    await setMilestoneDone(dbEnv, inserted.id, true);

    const fresh = await getMilestone(dbEnv, inserted.id);
    expect(fresh).toEqual({ ...inserted, done: true });
    expect(fresh?.done).toBe(true);

    expect(await getMilestone(dbEnv, "no-such-id")).toBeNull();
  });

  it("round-trips a proof document for a milestone", async () => {
    const inserted = await insertMilestone(dbEnv, newMilestone);
    await insertMilestoneDocument(dbEnv, {
      milestoneId: inserted.id,
      filename: "proof.pdf",
      text: "all unit tests pass",
    });

    const docs = await listMilestoneDocuments(dbEnv, inserted.id);
    expect(docs).toHaveLength(1);
    expect(docs[0].filename).toBe("proof.pdf");
    expect(typeof docs[0].id).toBe("string");
    expect(typeof docs[0].createdAt).toBe("string");

    expect(await listMilestoneDocuments(dbEnv, "no-such-milestone")).toEqual([]);
  });
});
