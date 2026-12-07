// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApiError } from "../../lib/api.ts";
import type {
  GenerateMilestonesResult,
  Milestone,
} from "../../lib/api-milestones.ts";
import {
  clearGenerationGuard,
  guardKey,
  hasAttempted,
} from "./GenerationGuard.ts";
import { addDaysISO } from "./DayNav.tsx";
import {
  createDailyScreenController,
  type DailyScreenDeps,
  type MilestoneView,
} from "./MilestoneList.tsx";
import { provenanceLine } from "./MilestoneRow.tsx";

// Headless daily-screen tests: the day's load/generate-guard contract,
// optimistic tick + rollback, proof attach, and verbatim provenance are
// exercised through the exported framework-free controller — same precedent as
// Task 5's headless grid tests and Task 6's headless chat tests (no DOM
// renderer installed).

const USER = "user@example.com";
const TODAY = "2026-12-07";
const OTHER_DAY = "2026-12-08";

function milestoneFixture(overrides: Partial<MilestoneView> = {}): MilestoneView {
  return {
    id: "ms-1",
    taskId: "task-1",
    day: TODAY,
    title: "Solve problems 1–2",
    dueTime: "12:00",
    source: "from acceptance criteria",
    done: false,
    createdAt: "2026-12-07T08:00:00.000Z",
    documents: [],
    ...overrides,
  };
}

function mockDeps(
  milestones: MilestoneView[] = [milestoneFixture()],
): DailyScreenDeps {
  return {
    userId: USER,
    getToday: () => TODAY,
    listMilestones: vi.fn(async () => ({ milestones })),
    generateMilestones: vi.fn(
      async (): Promise<GenerateMilestonesResult> => ({
        milestones: milestones as Milestone[],
        created: true,
      }),
    ),
    setMilestoneDone: vi.fn(async (id: string, done: boolean) => ({
      milestone: { ...milestoneFixture(), id, done },
    })),
    addMilestoneDocument: vi.fn(async () => ({ documentId: "doc-1" })),
    listMilestoneDocuments: vi.fn(async () => ({ documents: [] })),
    extractDocument: vi.fn(async (file: File) => ({
      filename: file.name,
      text: "extracted-proof-text",
    })),
  };
}

beforeEach(() => {
  clearGenerationGuard();
});

describe("daily-screen", () => {
  it("today + empty list → exactly ONE generate call then the list is refetched", async () => {
    const generated = [milestoneFixture({ id: "ms-new" })];
    const deps = mockDeps([]);
    let calls = 0;
    deps.listMilestones = vi.fn(async () => {
      calls += 1;
      return { milestones: calls === 1 ? [] : generated };
    });
    deps.generateMilestones = vi.fn(async () => ({
      milestones: generated as Milestone[],
      created: true,
    }));
    const screen = createDailyScreenController(deps);
    await screen.load(TODAY);
    expect(deps.generateMilestones).toHaveBeenCalledTimes(1);
    expect(deps.generateMilestones).toHaveBeenCalledWith(TODAY);
    // Initial list + refetch after generation.
    expect(deps.listMilestones).toHaveBeenCalledTimes(2);
    expect(screen.getSnapshot().status).toBe("ready");
    expect(screen.getSnapshot().milestones).toEqual(generated);
  });

  it("second mount makes zero additional calls, incl. the 201-zero-rows case", async () => {
    const deps = mockDeps([]);
    deps.generateMilestones = vi.fn(async () => ({
      milestones: [],
      created: true,
    }));
    const first = createDailyScreenController(deps);
    await first.load(TODAY);
    expect(deps.generateMilestones).toHaveBeenCalledTimes(1);
    expect(first.getSnapshot().status).toBe("empty");

    const second = createDailyScreenController(deps);
    await second.load(TODAY);
    expect(deps.generateMilestones).toHaveBeenCalledTimes(1);
    expect(second.getSnapshot().status).toBe("empty");
  });

  it("tick toggles optimistically and rolls back on PATCH 422", async () => {
    const deps = mockDeps([milestoneFixture({ done: false })]);
    let release!: (value: { milestone: MilestoneView }) => void;
    deps.setMilestoneDone = vi.fn(
      () =>
        new Promise<{ milestone: MilestoneView }>((resolve) => {
          release = resolve;
        }),
    );
    const screen = createDailyScreenController(deps);
    await screen.load(TODAY);
    const pending = screen.toggleDone("ms-1");
    // Optimistic flip lands before the PATCH resolves.
    expect(
      screen.getSnapshot().milestones.find((row) => row.id === "ms-1")?.done,
    ).toBe(true);
    release({ milestone: milestoneFixture({ done: true }) });
    await pending;
    expect(
      screen.getSnapshot().milestones.find((row) => row.id === "ms-1")?.done,
    ).toBe(true);

    // Rejection rolls back to fetched server truth with an inline error.
    deps.setMilestoneDone = vi.fn(async () => {
      throw new ApiError("done must be a boolean", 422);
    });
    await screen.toggleDone("ms-1");
    const snapshot = screen.getSnapshot();
    expect(
      snapshot.milestones.find((row) => row.id === "ms-1")?.done,
    ).toBe(true);
    expect(snapshot.banner).toBeTruthy();
    expect(snapshot.bannerStatus).toBe(422);
  });

  it("proof file → extractDocument then addMilestoneDocument with {filename, text}", async () => {
    const deps = mockDeps();
    deps.extractDocument = vi.fn(async (file: File) => ({
      filename: file.name,
      text: "proof-text-from-file",
    }));
    const screen = createDailyScreenController(deps);
    await screen.load(TODAY);
    const file = new File(["proof-text-from-file"], "proof.txt", {
      type: "text/plain",
    });
    await screen.attachProof("ms-1", file);
    expect(deps.extractDocument).toHaveBeenCalledTimes(1);
    expect(deps.extractDocument).toHaveBeenCalledWith(file);
    expect(deps.addMilestoneDocument).toHaveBeenCalledTimes(1);
    expect(deps.addMilestoneDocument).toHaveBeenCalledWith("ms-1", {
      filename: "proof.txt",
      text: "proof-text-from-file",
    });
  });

  it("source is carried verbatim as the provenance line", async () => {
    const source = 'from e2e-sample.pdf <b>exactly</b> & "quotes" — verbatim';
    const deps = mockDeps([milestoneFixture({ source })]);
    const screen = createDailyScreenController(deps);
    await screen.load(TODAY);
    expect(screen.getSnapshot().milestones[0]?.source).toBe(source);
  });

  it("provenance renders single-from (mockup: `by 12:00 · from acceptance criteria`)", () => {
    expect(provenanceLine("12:00", "from acceptance criteria")).toBe(
      "by 12:00 · from acceptance criteria",
    );
    expect(provenanceLine(null, "from routine block")).toBe("from routine block");
  });

  it("malformed-generation 422 → inline error, guard marks attempted (no loop)", async () => {
    const deps = mockDeps([]);
    deps.generateMilestones = vi.fn(async () => {
      throw new ApiError("malformed milestone output", 422);
    });
    const first = createDailyScreenController(deps);
    await first.load(TODAY);
    const snapshot = first.getSnapshot();
    expect(snapshot.banner).toMatch(/malformed milestone output/);
    expect(snapshot.bannerStatus).toBe(422);
    expect(hasAttempted(USER, TODAY)).toBe(true);
    expect(guardKey(USER, TODAY)).toBe(`${USER}:${TODAY}`);

    const second = createDailyScreenController(deps);
    await second.load(TODAY);
    // No retry loop: still exactly the one failed attempt.
    expect(deps.generateMilestones).toHaveBeenCalledTimes(1);
  });

  it("a non-today day NEVER auto-generates", async () => {
    const deps = mockDeps([]);
    const screen = createDailyScreenController(deps);
    await screen.load(OTHER_DAY);
    expect(deps.generateMilestones).not.toHaveBeenCalled();
    expect(screen.getSnapshot().status).toBe("empty");
    expect(screen.getSnapshot().milestones).toEqual([]);
  });

  it("progress is done/total and DayNav sends explicit YYYY-MM-DD strings", async () => {
    const deps = mockDeps([
      milestoneFixture({ id: "ms-1", done: true }),
      milestoneFixture({ id: "ms-2", done: false }),
    ]);
    const screen = createDailyScreenController(deps);
    await screen.load(TODAY);
    expect(screen.getSnapshot().doneCount).toBe(1);
    expect(screen.getSnapshot().totalCount).toBe(2);
    expect(addDaysISO(TODAY, 1)).toBe(OTHER_DAY);
    expect(addDaysISO(TODAY, -1)).toBe("2026-12-06");
    expect(addDaysISO(TODAY, 1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
