import { beforeEach, describe, expect, it, vi } from "vitest";
import { callModel, RateLimitedError } from "../src/ai/gateway";
import { MAX_FIX_ITERATIONS, runValidationLoop } from "../src/validate/fixer";
import type { Env } from "../src/env";
import type { Task } from "../src/db/queries";
import type {
  FixedEvent,
  ScheduleBlock,
  UserSettings,
} from "../src/validate/rules";

// The fixer's ONE model path is mocked — never real NIM (Task 6/8 discipline:
// tests `vi.mock` the gateway; the loop must go through callModel only).
vi.mock("../src/ai/gateway", () => ({
  callModel: vi.fn(),
  RateLimitedError: class RateLimitedError extends Error {},
}));
const callModelMock = vi.mocked(callModel);

// Test-only Env: callModel is fully mocked, so no bindings are ever read.
const env = {} as unknown as Env;

// Fixtures (mirror rules.test.ts) ------------------------------------------------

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

const TASK = task("t1", null);

/** Fresh copy each test — the loop must never mutate its input. */
function overlappingBlocks(): ScheduleBlock[] {
  // b2 starts before b1 ends → exactly one `overlap` violation (names b2).
  return [block("b1", 1, "09:00", "11:00"), block("b2", 1, "10:00", "12:00")];
}

const FIXED: FixedEvent[] = [];

beforeEach(() => {
  callModelMock.mockReset();
});

// Tests -------------------------------------------------------------------------

describe("runValidationLoop — bounded fixer loop (spec §6)", () => {
  it("(a) converging patch → iterations: 1, residual: [], exactly 1 callModel", async () => {
    // Moves b2 out of b1's window → the re-validation comes back clean.
    callModelMock.mockResolvedValue(
      JSON.stringify({ moves: [{ blockId: "b2", start: "12:00", end: "14:00" }] }),
    );

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    expect(result.iterations).toBe(1);
    expect(result.residual).toEqual([]);
    expect(result.blocks.map((b) => [b.id, b.start, b.end])).toEqual([
      ["b1", "09:00", "11:00"],
      ["b2", "12:00", "14:00"],
    ]);
    expect(callModelMock).toHaveBeenCalledTimes(1);

    // The repair prompt carries the current blocks and the violations.
    const prompt = callModelMock.mock.calls[0][0].messages
      .map((m) => m.content)
      .join("\n");
    expect(prompt).toContain("<context>");
    expect(prompt).toContain("overlap");
    expect(prompt).toContain("b2");
  });

  it("(b) NEVER-converging mock → exactly 3 callModel calls, residual non-empty, returns (does not hang)", async () => {
    // Every reply keeps b2 overlapping b1 — the loop can never converge.
    callModelMock.mockResolvedValue(
      JSON.stringify({ moves: [{ blockId: "b2", start: "10:30", end: "12:00" }] }),
    );

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    // THE cap proof: overshoot by even 1 call is a Critical (spec §6 hard cap).
    expect(callModelMock).toHaveBeenCalledTimes(3);
    expect(result.iterations).toBe(3);
    expect(result.iterations).toBeLessThanOrEqual(MAX_FIX_ITERATIONS);
    expect(result.residual.length).toBeGreaterThan(0);
    expect(result.residual[0].rule).toBe("overlap");
  });

  it("(c) already-valid input → iterations: 0, residual: [], ZERO callModel calls", async () => {
    const blocks = [block("b1", 1, "09:00", "10:00")];

    const result = await runValidationLoop(blocks, FIXED, [TASK], SETTINGS, env);

    expect(result).toEqual({ blocks, residual: [], iterations: 0 });
    expect(callModelMock).not.toHaveBeenCalled();
  });

  it("a converging patch via drops → iterations: 1, residual: [], exactly 1 callModel", async () => {
    callModelMock.mockResolvedValue(JSON.stringify({ drops: ["b2"] }));

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    expect(result.iterations).toBe(1);
    expect(result.residual).toEqual([]);
    expect(result.blocks.map((b) => b.id)).toEqual(["b1"]);
    expect(callModelMock).toHaveBeenCalledTimes(1);
  });

  it("the cap constant is the spec's value: MAX_FIX_ITERATIONS === 3", () => {
    expect(MAX_FIX_ITERATIONS).toBe(3);
  });

  it("RateLimitedError propagates immediately (no retry) for the route to surface as a clean 429", async () => {
    callModelMock.mockRejectedValue(new RateLimitedError("40 RPM exceeded"));

    await expect(
      runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env),
    ).rejects.toBeInstanceOf(RateLimitedError);

    // Exactly one attempt — the loop never retries a rate-limit rejection.
    expect(callModelMock).toHaveBeenCalledTimes(1);
  });

  it("an unparseable patch is a no-op — the loop still stops at the cap", async () => {
    callModelMock.mockResolvedValue("not JSON at all");

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    expect(callModelMock).toHaveBeenCalledTimes(3);
    expect(result.iterations).toBe(3);
    expect(result.residual.length).toBeGreaterThan(0);
    // Input never mutated: blocks are exactly what went in.
    expect(result.blocks).toEqual(overlappingBlocks());
  });

  it("patch fields outside the shared bounds (day 7) are rejected as untrusted data", async () => {
    // day: 7 + a fixing move — if applied the routine would go clean, so a
    // non-empty residual proves the out-of-bounds patch was never applied.
    callModelMock.mockResolvedValue(
      JSON.stringify({
        moves: [{ blockId: "b2", day: 7, start: "12:00", end: "14:00" }],
      }),
    );

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    expect(callModelMock).toHaveBeenCalledTimes(3);
    expect(result.iterations).toBe(3);
    expect(result.residual.length).toBeGreaterThan(0);
  });

  it("a patch referencing an unknown blockId is rejected wholesale (Task 8 discipline)", async () => {
    callModelMock.mockResolvedValue(
      JSON.stringify({
        moves: [
          { blockId: "b2", start: "12:00", end: "14:00" }, // would fix it…
          { blockId: "ghost", start: "15:00", end: "16:00" }, // …but this id is unknown
        ],
      }),
    );

    const result = await runValidationLoop(overlappingBlocks(), FIXED, [TASK], SETTINGS, env);

    expect(callModelMock).toHaveBeenCalledTimes(3);
    expect(result.residual.length).toBeGreaterThan(0);
    // The valid move was NOT partially applied.
    expect(result.blocks.map((b) => b.start)).toEqual(["09:00", "10:00"]);
  });
});
