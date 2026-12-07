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
  acceptanceCriteria: "3 problems solved",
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
  acceptanceCriteria: "3 problems solved",
  proofType: null,
  verificationMode: "full",
  createdAt: "2026-12-01T00:00:00.000Z",
};

function mockDeps() {
  return {
    createTask: vi.fn(async (input: unknown) => ({ task: { ...ORIGINAL, ...(input as object), id: "task-9" } })),
    updateTask: vi.fn(async () => ({ task: ORIGINAL })),
    addTaskDocument: vi.fn(async () => ({ documentId: "doc-1", status: "pending" })),
  };
}

describe("task-dialog", () => {
  it("empty title blocks submit and never calls createTask", async () => {
    const deps = mockDeps();
    await expect(
      submitTaskDialog({
        mode: { kind: "create" },
        fields: { ...BASE_FIELDS, title: "   " },
        documents: [],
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
      documents: [],
      deps,
    });
    expect(deps.createTask).toHaveBeenCalledTimes(1);
    expect(deps.createTask).toHaveBeenCalledWith({
      title: "Algorithms homework",
      description: "",
      type: "obligation",
      source: "manual",
      estHoursPerWeek: 4,
      acceptanceCriteria: "3 problems solved",
    });
    expect(buildCreateInput(BASE_FIELDS)).toEqual({
      title: "Algorithms homework",
      description: "",
      type: "obligation",
      source: "manual",
      estHoursPerWeek: 4,
      acceptanceCriteria: "3 problems solved",
    });
  });

  it("edit mode calls updateTask with the patch of changed fields", async () => {
    const deps = mockDeps();
    await submitTaskDialog({
      mode: { kind: "edit", task: ORIGINAL },
      fields: { ...BASE_FIELDS, title: "Algorithms redo", amount: "5" },
      documents: [],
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

  // Attach-flow gap (Task 4 review): the paperclip buffers `extractDocument`
  // `{ filename, text }` outputs in `documents`; submit lands each one via
  // `addTaskDocument(task.id, { filename, text })` after create/update.
  it("attach flow: buffered documents land via addTaskDocument with {filename, text}", async () => {
    const deps = mockDeps();
    const { task } = await submitTaskDialog({
      mode: { kind: "create" },
      fields: BASE_FIELDS,
      documents: [
        { filename: "notes.txt", text: "solve problems 1-4" },
        { filename: "plan.md", text: "# Week 3" },
      ],
      deps,
    });
    expect(task.id).toBe("task-9");
    expect(deps.addTaskDocument).toHaveBeenCalledTimes(2);
    expect(deps.addTaskDocument).toHaveBeenNthCalledWith(1, "task-9", {
      filename: "notes.txt",
      text: "solve problems 1-4",
    });
    expect(deps.addTaskDocument).toHaveBeenNthCalledWith(2, "task-9", {
      filename: "plan.md",
      text: "# Week 3",
    });
  });
});
