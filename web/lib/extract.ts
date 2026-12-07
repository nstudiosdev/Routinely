// Client-side document extraction.
//
// Spec constraint: document parsing NEVER runs in the Worker (10 ms CPU
// limit) — the worker only receives `{ filename, text }` (see
// `worker/src/routes/documents.ts`). `.txt`/`.md` travel verbatim via
// `file.text()`; `.pdf` goes through the `pdfjs-dist` text layer on the main
// thread (no worker thread needed); anything else is a typed rejection.

export interface ExtractedDocument {
  filename: string;
  text: string;
}

export class UnsupportedDocumentError extends Error {
  readonly filename: string;
  readonly mediaType: string;

  constructor(filename: string, mediaType: string) {
    super(
      `Cannot extract text from "${filename}" (${mediaType || "unknown type"}): ` +
        "attach a .txt, .md, or .pdf file.",
    );
    this.name = "UnsupportedDocumentError";
    this.filename = filename;
    this.mediaType = mediaType;
  }
}

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : "";
}

function isPlainText(file: File, extension: string): boolean {
  if (extension === "txt" || extension === "md") return true;
  const mediaType = file.type.toLowerCase();
  return mediaType === "text/plain" || mediaType === "text/markdown";
}

function isPdf(file: File, extension: string): boolean {
  if (extension === "pdf") return true;
  return file.type.toLowerCase() === "application/pdf";
}

// Minimal structural typing over the pdfjs text-layer surface we use —
// resolved from the types `pdfjs-dist` ships (`pdf.d.mts` → `types/`).
import type {
  PDFDocumentLoadingTask,
  PDFDocumentProxy,
} from "pdfjs-dist/legacy/build/pdf.mjs";

async function extractPdfText(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask: PDFDocumentLoadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
  });
  const document: PDFDocumentProxy = await loadingTask.promise;
  try {
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
          .join(" "),
      );
    }
    return pages.join("\n").trim();
  } finally {
    await loadingTask.destroy();
  }
}

export async function extractDocument(file: File): Promise<ExtractedDocument> {
  const extension = extensionOf(file.name);
  if (isPlainText(file, extension)) {
    return { filename: file.name, text: await file.text() };
  }
  if (isPdf(file, extension)) {
    return { filename: file.name, text: await extractPdfText(file) };
  }
  throw new UnsupportedDocumentError(file.name, file.type);
}
