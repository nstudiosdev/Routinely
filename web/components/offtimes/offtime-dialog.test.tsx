// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { ApiError } from "../../lib/api.ts";
import {
  buildCreateOfftimeInput,
  buildUpdateOfftimePatch,
  submitOfftimeDialog,
  type OfftimeDialogFields,
} from "./OfTimeDialog.tsx";
import type { Offtime } from "../../lib/api-offtimes.ts";

// Headless dialog tests: the dialog's submit contract (validation gate +
// exact worker bodies + worker-error surfacing) is exercised through its
// exported pure helpers, no DOM renderer installed — same precedent as the
// tasks dialog tests.

const BASE_FIELDS: OfftimeDialogFields = {
  title: "Uni lecture",
  startTime: "08:00",
  durationMinutes: "90",
  bufferBeforeMinutes: "10",
  bufferAfterMinutes: "5",
  days: [1, 3, 5],
};

const ORIGINAL: Offtime = {
  id: "off-1",
  title: "Uni lecture",
  recurRule: "FREQ=WEEKLY;BYDAY=MO,WE,FR",
  startTime: "08:00",
  durationMinutes: 90,
  bufferBeforeMinutes: 10,
  bufferAfterMinutes: 5,
};

function mockDeps() {
  return {
    createOfftime: vi.fn(async (input: unknown) => ({
      fixedEvent: { ...ORIGINAL, ...(input as object), id: "off-9" },
    })),
    updateOfftime: vi.fn(async (id: string, patch: unknown) => ({
      fixedEvent: { ...ORIGINAL, id, ...(patch as object) },
    })),
  };
}

describe("offtime-dialog", () => {
  it("no days blocks submit and never calls createOfftime", async () => {
    const deps = mockDeps();
    await expect(
      submitOfftimeDialog({
        mode: { kind: "create" },
        fields: { ...BASE_FIELDS, days: [] },
        deps,
      }),
    ).rejects.toThrow("at least one day");
    expect(deps.createOfftime).not.toHaveBeenCalled();
  });

  it('startTime "9" fails strict HH:MM validation inline', async () => {
    const deps = mockDeps();
    await expect(
      submitOfftimeDialog({
        mode: { kind: "create" },
        fields: { ...BASE_FIELDS, startTime: "9" },
        deps,
      }),
    ).rejects.toThrow("HH:MM");
    expect(deps.createOfftime).not.toHaveBeenCalled();
  });

  it("valid submit calls createOfftime with the exact worker body", async () => {
    const deps = mockDeps();
    await submitOfftimeDialog({
      mode: { kind: "create" },
      fields: BASE_FIELDS,
      deps,
    });
    expect(deps.createOfftime).toHaveBeenCalledTimes(1);
    expect(deps.createOfftime).toHaveBeenCalledWith({
      title: "Uni lecture",
      recurRule: "FREQ=WEEKLY;BYDAY=MO,WE,FR",
      startTime: "08:00",
      durationMinutes: 90,
      bufferBeforeMinutes: 10,
      bufferAfterMinutes: 5,
    });
    expect(buildCreateOfftimeInput(BASE_FIELDS)).toEqual({
      title: "Uni lecture",
      recurRule: "FREQ=WEEKLY;BYDAY=MO,WE,FR",
      startTime: "08:00",
      durationMinutes: 90,
      bufferBeforeMinutes: 10,
      bufferAfterMinutes: 5,
    });
  });

  it("edit mode calls updateOfftime with the patch of changed fields", async () => {
    const deps = mockDeps();
    await submitOfftimeDialog({
      mode: { kind: "edit", offtime: ORIGINAL },
      fields: { ...BASE_FIELDS, title: "Uni lab", days: [2, 4] },
      deps,
    });
    expect(deps.updateOfftime).toHaveBeenCalledTimes(1);
    expect(deps.updateOfftime).toHaveBeenCalledWith("off-1", {
      title: "Uni lab",
      recurRule: "FREQ=WEEKLY;BYDAY=TU,TH",
    });
    expect(deps.createOfftime).not.toHaveBeenCalled();
    expect(
      buildUpdateOfftimePatch(ORIGINAL, {
        ...BASE_FIELDS,
        title: "Uni lab",
        days: [2, 4],
      }),
    ).toEqual({ title: "Uni lab", recurRule: "FREQ=WEEKLY;BYDAY=TU,TH" });
  });

  it("a worker 422 rejection surfaces inline instead of succeeding", async () => {
    const deps = mockDeps();
    deps.createOfftime = vi.fn(async () => {
      throw new ApiError("recurRule: must name 1-7 days", 422);
    });
    await expect(
      submitOfftimeDialog({
        mode: { kind: "create" },
        fields: BASE_FIELDS,
        deps,
      }),
    ).rejects.toThrow("recurRule");
    expect(deps.createOfftime).toHaveBeenCalledTimes(1);
  });
});
