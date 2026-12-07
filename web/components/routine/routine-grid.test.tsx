// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { existsSync } from "node:fs";
import { ApiError } from "../../lib/api.ts";
import { slotKey } from "../../lib/slots.ts";
import {
  createRoutineGridController,
  type LatestRoutinePayload,
  type RoutineBlockView,
} from "./WeekGrid.tsx";
import { createRefreshController } from "./RefreshProvider.tsx";

// Headless grid tests: the grid's data contract (fetch arms, optimistic drag
// persistence, rollback, refetch) is exercised through the exported framework-
// free controller, no DOM renderer installed — same precedent as Task 3's
// headless auth tests and Task 4's headless dialog tests.

const BLOCK_A: RoutineBlockView = {
  id: "block-a",
  taskId: "task-1",
  day: 1,
  start: 600,
  end: 720,
  kind: "flexible",
};

const BLOCK_B: RoutineBlockView = {
  id: "block-b",
  taskId: "task-2",
  day: 3,
  start: 780,
  end: 840,
  kind: "flexible",
};

function latestFixture(): LatestRoutinePayload {
  return {
    routineId: "routine-1",
    version: 2,
    status: "draft",
    blocks: [BLOCK_A, BLOCK_B],
  };
}

function mockDeps(
  latest: LatestRoutinePayload | null = latestFixture(),
  patch: (
    routineId: string,
    blockId: string,
    body: Record<string, number>,
  ) => Promise<{ block: RoutineBlockView }> = async (_routineId, _blockId, body) => ({
    block: {
      ...BLOCK_A,
      day: (body["day"] as number) ?? BLOCK_A.day,
      start: (body["startMinutes"] as number) ?? BLOCK_A.start,
      end: ((body["startMinutes"] as number) ?? BLOCK_A.start) + 120,
    },
  }),
) {
  return {
    getLatestRoutine: vi.fn(async (): Promise<LatestRoutinePayload> => {
      if (latest === null) throw new Error("no fixture");
      return latest;
    }),
    patchBlock: vi.fn(patch),
  };
}

describe("routine-grid", () => {
  it("GET-latest fixture renders blocks at the correct grid slots", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    const snapshot = grid.getSnapshot();
    expect(snapshot.status).toBe("ready");
    expect(snapshot.routineId).toBe("routine-1");
    expect(snapshot.blocks.map((block) => slotKey(block.day, block.start))).toEqual([
      "1:600",
      "3:780",
    ]);
  });

  it("status 'none' renders the GenerateCTA arm", async () => {
    const deps = mockDeps({ routineId: null, version: null, status: "none", blocks: [] } satisfies LatestRoutinePayload);
    const grid = createRoutineGridController(deps);
    await grid.load();
    expect(grid.getSnapshot().status).toBe("empty");
  });

  it("routine action bar is gone: RefreshBar module deleted (mockup has no header buttons)", () => {
    expect(existsSync(new URL("./RefreshBar.tsx", import.meta.url))).toBe(false);
  });

  it("needs_questions renders the QuestionsPanel arm (Review Focus #3)", async () => {
    const deps = mockDeps({
      routineId: null,
      version: null,
      status: "needs_questions",
      blocks: [],
      questions: ["When do you wake up?", "Gym days?"],
    } satisfies LatestRoutinePayload);
    const grid = createRoutineGridController(deps);
    await grid.load();
    const snapshot = grid.getSnapshot();
    expect(snapshot.status).toBe("questions");
    expect(snapshot.questions).toEqual(["When do you wake up?", "Gym days?"]);
  });

  it("429 error renders an inline banner, never a blank page (Review Focus #3)", async () => {
    const deps = mockDeps(latestFixture());
    deps.getLatestRoutine = vi.fn(async (): Promise<LatestRoutinePayload> => {
      throw new ApiError("rate_limited", 429);
    });
    const grid = createRoutineGridController(deps);
    await grid.load();
    const snapshot = grid.getSnapshot();
    expect(snapshot.status).toBe("error");
    expect(snapshot.banner).toBeTruthy();
    expect(snapshot.bannerStatus).toBe(429);
  });

  it("drag end calls patchBlock with snapped {day, startMinutes}", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    await grid.moveBlock("block-a", 2, 607);
    expect(deps.patchBlock).toHaveBeenCalledTimes(1);
    expect(deps.patchBlock).toHaveBeenCalledWith("routine-1", "block-a", {
      day: 2,
      startMinutes: 615,
    });
    // Reconciled with the response row, not the optimistic guess.
    expect(grid.getSnapshot().blocks.find((block) => block.id === "block-a")).toEqual({
      ...BLOCK_A,
      day: 2,
      start: 615,
      end: 735,
    });
  });

  it("PATCH 422 rolls the block back to fetched server truth (Review Focus #4)", async () => {
    const deps = mockDeps();
    deps.patchBlock = vi.fn(async () => {
      throw new ApiError("no open slot this week", 422);
    });
    const grid = createRoutineGridController(deps);
    await grid.load();
    await grid.moveBlock("block-a", 4, 900);
    const snapshot = grid.getSnapshot();
    expect(snapshot.blocks.find((block) => block.id === "block-a")).toEqual(BLOCK_A);
    expect(snapshot.banner).toBeTruthy();
    expect(snapshot.bannerStatus).toBe(422);
  });

  it("refresh() triggers a refetch (Task 6 contract)", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    expect(deps.getLatestRoutine).toHaveBeenCalledTimes(1);
    await grid.refresh();
    expect(deps.getLatestRoutine).toHaveBeenCalledTimes(2);
  });

  it("useRoutineRefresh contract: refresh() bumps version and refetches", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    const refresher = createRefreshController(() => {
      void grid.refresh();
    });
    expect(refresher.getVersion()).toBe(0);
    refresher.refresh();
    expect(refresher.getVersion()).toBe(1);
    await vi.waitFor(() => {
      expect(deps.getLatestRoutine).toHaveBeenCalledTimes(2);
    });
  });
});
