// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect } from "vitest";
import { extractDocument, UnsupportedDocumentError } from "./extract.ts";

// Client-side document extraction (spec: never runs in the Worker — the worker
// only receives `{ filename, text }`). `.txt`/`.md` travel verbatim via
// `file.text()`; anything non-textual and non-PDF is a typed rejection.

function textFile(name: string, type: string, contents: string): File {
  return new File([contents], name, { type });
}

describe("extractDocument", () => {
  it("returns a .txt file verbatim as { filename, text }", async () => {
    const file = textFile("notes.txt", "text/plain", "solve problems 1-4\nshow working");
    await expect(extractDocument(file)).resolves.toEqual({
      filename: "notes.txt",
      text: "solve problems 1-4\nshow working",
    });
  });

  it("returns a .md file verbatim as { filename, text }", async () => {
    const file = textFile("plan.md", "text/markdown", "# Week 3\n- drills daily");
    await expect(extractDocument(file)).resolves.toEqual({
      filename: "plan.md",
      text: "# Week 3\n- drills daily",
    });
  });

  it("throws a typed error for a non-extractable file type", async () => {
    const file = new File([new Uint8Array([137, 80, 78, 71])], "photo.png", {
      type: "image/png",
    });
    const failure = await extractDocument(file).then(
      () => null,
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(UnsupportedDocumentError);
    expect((failure as UnsupportedDocumentError).name).toBe("UnsupportedDocumentError");
  });
});
