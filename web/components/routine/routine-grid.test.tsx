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
  type RoutineGridSnapshot,
} from "./WeekGrid.tsx";
import { routeGenerationResult } from "./GenerateCTA.tsx";
import type { GenerateRoutineResult } from "../../lib/api-routine.ts";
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

// Task 23: the worker's `residual`/`violations` entries are what the fixer
// could NOT repair (Task 22 clamps/drops out-of-bounds blocks). Two binding
// carry-forwards: a residual entry may name a block that was DROPPED and never
// persisted (dangling id — display only), and a fully-dropped draft persists
// with ZERO blocks, which must never render as an empty-but-healthy week.
const BOUNDS_CLAMPED = {
  rule: "bounds",
  blockId: "block-a",
  message:
    "Block 04:30–06:30 on day 1 lies outside 07:00–23:00; moved to 07:00–09:00",
};

const BOUNDS_DROPPED = {
  rule: "bounds",
  blockId: "block-dropped",
  message:
    "Block 23:00–23:59 on day 4 lies outside 07:00–23:00; dropped (59 min does not fit the 960 min window)",
};

function generationFixture(
  overrides: Partial<GenerateRoutineResult> = {},
): GenerateRoutineResult {
  return {
    routineId: "routine-1",
    version: 3,
    status: "draft",
    blocks: [BLOCK_A, BLOCK_B],
    violations: [],
    iterations: 1,
    residual: [],
    ...overrides,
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

  // --- Task 23: unrepaired generation violations -----------------------------

  it("generate response with 2 violations renders a persistent warning banner", async () => {
    const grid = createRoutineGridController(mockDeps());
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        violations: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
        residual: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
      }),
    );
    const snapshot = grid.getSnapshot();
    expect(snapshot.violationBanner).toBeTruthy();
    expect(snapshot.violationBanner).toContain("2 issue(s) could not be auto-fixed");
    expect(snapshot.violationBanner).toContain(BOUNDS_CLAMPED.message);
    expect(snapshot.violations).toHaveLength(2);
    // A warning, never an error: the grid stays ready and interactive.
    expect(snapshot.status).toBe("ready");
    expect(snapshot.banner).toBeNull();
  });

  it("the warning survives the automatic refetch that follows a generation", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        violations: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
        residual: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
      }),
    );
    // Chat `changes` / generate `onChanged` re-run the load — the banner stays.
    await grid.load();
    expect(grid.getSnapshot().violationBanner).toContain(
      "2 issue(s) could not be auto-fixed",
    );
    expect(grid.getSnapshot().violations).toHaveLength(2);
  });

  it("a clean generate response shows no banner", async () => {
    const grid = createRoutineGridController(mockDeps());
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        violations: [BOUNDS_CLAMPED],
        residual: [BOUNDS_CLAMPED],
      }),
    );
    expect(grid.getSnapshot().violationBanner).toBeTruthy();
    // The next generation came back clean → the warning is cleared.
    grid.reportGeneration(generationFixture());
    const snapshot = grid.getSnapshot();
    expect(snapshot.violationBanner).toBeNull();
    expect(snapshot.violations).toEqual([]);
  });

  it("a manual refresh clears the warning", async () => {
    const grid = createRoutineGridController(mockDeps());
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        violations: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
        residual: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
      }),
    );
    await grid.refresh();
    const snapshot = grid.getSnapshot();
    expect(snapshot.violationBanner).toBeNull();
    expect(snapshot.violations).toEqual([]);
    expect(snapshot.status).toBe("ready");
  });

  it("dropped-block residual ids are display only — dangling ids are never looked up", async () => {
    const deps = mockDeps();
    const grid = createRoutineGridController(deps);
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        // `block-dropped` was never persisted: it is absent from `blocks`.
        blocks: [BLOCK_A],
        violations: [BOUNDS_DROPPED],
        residual: [BOUNDS_DROPPED],
      }),
    );
    const snapshot = grid.getSnapshot();
    expect(snapshot.violationBanner).toContain(BOUNDS_DROPPED.message);
    expect(snapshot.violations[0]?.blockId).toBe("block-dropped");
    // The persisted rows are untouched — the dangling id resolves to nothing.
    expect(snapshot.blocks.map((block) => block.id)).toEqual(["block-a"]);
  });

  it("a draft whose every block was dropped says no blocks survived", async () => {
    const grid = createRoutineGridController(mockDeps());
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        blocks: [],
        violations: [BOUNDS_DROPPED],
        residual: [BOUNDS_DROPPED],
      }),
    );
    const banner = grid.getSnapshot().violationBanner ?? "";
    expect(banner.toLowerCase()).toContain("no blocks survived the schedule window");
    // The residual count is still surfaced next to the zero-block headline.
    expect(banner).toContain("1 issue(s) could not be auto-fixed");
  });

  it("a reloaded zero-block draft is never rendered as an empty-but-healthy week", async () => {
    const deps = mockDeps({
      routineId: "routine-1",
      version: 4,
      status: "draft",
      blocks: [],
    } satisfies LatestRoutinePayload);
    const grid = createRoutineGridController(deps);
    await grid.load();
    const snapshot = grid.getSnapshot();
    expect(snapshot.status).toBe("ready");
    expect((snapshot.violationBanner ?? "").toLowerCase()).toContain(
      "no blocks survived the schedule window",
    );
  });

  it("a needs_questions answer writes nothing and keeps the last warning", async () => {
    const grid = createRoutineGridController(mockDeps());
    await grid.load();
    grid.reportGeneration(
      generationFixture({
        violations: [BOUNDS_CLAMPED],
        residual: [BOUNDS_CLAMPED],
      }),
    );
    grid.reportGeneration({
      routineId: null,
      version: null,
      status: "needs_questions",
      questions: ["When do you wake up?"],
      violations: [],
      iterations: 0,
      residual: [],
    });
    expect(grid.getSnapshot().violationBanner).toContain(
      "1 issue(s) could not be auto-fixed",
    );
  });

  // --- Task 23.5: the generate flows actually reach the banner ---------------
  //
  // GenerateCTA / QuestionsPanel are headless-untestable in this repo (no DOM
  // renderer, no testing-library — the suite runs on a bare `vitest`), so the
  // wiring is proven at the exact seam both components call on resolve:
  // `routeGenerationResult(result, { onGenerated, onChanged, onQuestions })`,
  // where `onGenerated` is precisely what WeekGrid passes —
  // `controller.reportGeneration`. The assertions read the controller's
  // notified snapshot, i.e. what the grid would render.
  function wireGenerateFlow(deps: ReturnType<typeof mockDeps>) {
    const emitted: RoutineGridSnapshot[] = [];
    const grid = createRoutineGridController({
      ...deps,
      notify: (next) => emitted.push(next),
    });
    const onChanged = vi.fn();
    const onQuestions = vi.fn();
    async function route(result: GenerateRoutineResult): Promise<void> {
      routeGenerationResult(result, {
        onGenerated: grid.reportGeneration,
        onChanged,
        onQuestions,
      });
    }
    return {
      grid,
      route,
      onChanged,
      onQuestions,
      lastSnapshot: () => emitted[emitted.length - 1],
    };
  }

  it("a generate response with violations reaches the grid banner through the CTA path", async () => {
    const deps = mockDeps();
    const flow = wireGenerateFlow(deps);
    await flow.grid.load();
    const fetchCountAfterLoad = deps.getLatestRoutine.mock.calls.length;

    await flow.route(
      generationFixture({
        violations: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
        residual: [BOUNDS_CLAMPED, BOUNDS_DROPPED],
      }),
    );

    const rendered = flow.lastSnapshot();
    expect(rendered.violationBanner).toContain("2 issue(s) could not be auto-fixed");
    expect(rendered.violationBanner).toContain(BOUNDS_CLAMPED.message);
    expect(rendered.violations).toHaveLength(2);
    expect(rendered.status).toBe("ready");
    // The response's persisted blocks are the grid truth immediately.
    expect(rendered.blocks.map((block) => block.id)).toEqual(["block-a", "block-b"]);
    // Existing refresh contract intact — onChanged still fires exactly once,
    // and reporting itself triggers NO extra fetch (no double-refresh).
    expect(flow.onChanged).toHaveBeenCalledTimes(1);
    expect(deps.getLatestRoutine.mock.calls.length).toBe(fetchCountAfterLoad);
  });

  it("a clean generate response through the CTA path shows no banner", async () => {
    const deps = mockDeps();
    const flow = wireGenerateFlow(deps);
    await flow.grid.load();
    await flow.route(
      generationFixture({
        violations: [BOUNDS_CLAMPED],
        residual: [BOUNDS_CLAMPED],
      }),
    );
    expect(flow.lastSnapshot().violationBanner).toBeTruthy();

    await flow.route(generationFixture());

    const rendered = flow.lastSnapshot();
    expect(rendered.violationBanner).toBeNull();
    expect(rendered.violations).toEqual([]);
    expect(rendered.status).toBe("ready");
    expect(flow.onChanged).toHaveBeenCalledTimes(2);
    expect(flow.onQuestions).not.toHaveBeenCalled();
  });

  it("a needs_questions answer stays on the questions arm and keeps the last warning", async () => {
    const deps = mockDeps();
    const flow = wireGenerateFlow(deps);
    await flow.grid.load();
    await flow.route(
      generationFixture({
        violations: [BOUNDS_CLAMPED],
        residual: [BOUNDS_CLAMPED],
      }),
    );

    await flow.route({
      routineId: null,
      version: null,
      status: "needs_questions",
      questions: ["When do you wake up?"],
      violations: [],
      iterations: 0,
      residual: [],
    });

    expect(flow.onQuestions).toHaveBeenCalledTimes(1);
    expect(flow.onQuestions).toHaveBeenCalledWith(["When do you wake up?"]);
    // Nothing was persisted, so the previous warning is still honest.
    expect(flow.lastSnapshot().violationBanner).toContain(
      "1 issue(s) could not be auto-fixed",
    );
    expect(flow.onChanged).toHaveBeenCalledTimes(1);
  });
});
