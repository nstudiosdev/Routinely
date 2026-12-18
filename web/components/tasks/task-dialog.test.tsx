// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import {
  buildCreateInput,
  buildUpdatePatch,
  submitTaskDialog,
  type TaskDialogFields,
} from "./TaskDialog.tsx";
import type { Task } from "../../lib/api-tasks.ts";

// Headless dialog tests: the dialog's submit contract (validation gate +
// exact worker bodies) is exercised through its exported pure helpers, no DOM
// renderer installed — same precedent as Task 3's headless auth tests.

const BASE_FIELDS: TaskDialogFields = {
  title: "Algorithms homework",
  taskType: "obligation",
  amount: "4",
};

const ORIGINAL: Task = {
  id: "task-1",
  title: "Algorithms homework",
  description: "",
  type: "obligation",
  source: "manual",
  weight: null,
  estHoursPerWeek: 4,
  estMinutesPerDay: 0,
  deadline: null,
  proofType: null,
  verificationMode: "full",
  createdAt: "2026-12-01T00:00:00.000Z",
};

function mockDeps() {
  return {
    createTask: vi.fn(async (input: unknown) => ({ task: { ...ORIGINAL, ...(input as object), id: "task-9" } })),
    updateTask: vi.fn(async () => ({ task: ORIGINAL })),
  };
}

describe("task-dialog", () => {
  it("empty title blocks submit and never calls createTask", async () => {
    const deps = mockDeps();
    await expect(
      submitTaskDialog({
        mode: { kind: "create" },
        fields: { ...BASE_FIELDS, title: "   " },
        deps,
      }),
    ).rejects.toThrow("Enter a task title.");
    expect(deps.createTask).not.toHaveBeenCalled();
  });

  it("valid submit calls createTask with the exact worker body", async () => {
    const deps = mockDeps();
    await submitTaskDialog({
      mode: { kind: "create" },
      fields: BASE_FIELDS,
      deps,
    });
    expect(deps.createTask).toHaveBeenCalledTimes(1);
    expect(deps.createTask).toHaveBeenCalledWith({
      title: "Algorithms homework",
      description: "",
      type: "obligation",
      source: "manual",
      estHoursPerWeek: 4,
    });
    expect(buildCreateInput(BASE_FIELDS)).toEqual({
      title: "Algorithms homework",
      description: "",
      type: "obligation",
      source: "manual",
      estHoursPerWeek: 4,
    });
  });

  it("edit mode calls updateTask with the patch of changed fields", async () => {
    const deps = mockDeps();
    await submitTaskDialog({
      mode: { kind: "edit", task: ORIGINAL },
      fields: { ...BASE_FIELDS, title: "Algorithms redo", amount: "5" },
      deps,
    });
    expect(deps.updateTask).toHaveBeenCalledTimes(1);
    expect(deps.updateTask).toHaveBeenCalledWith("task-1", {
      title: "Algorithms redo",
      estHoursPerWeek: 5,
    });
    expect(deps.createTask).not.toHaveBeenCalled();
    expect(
      buildUpdatePatch(ORIGINAL, { ...BASE_FIELDS, title: "Algorithms redo", amount: "5" }),
    ).toEqual({ title: "Algorithms redo", estHoursPerWeek: 5 });
  });
});
