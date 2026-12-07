// Proof attach — paperclip flow for one milestone (Task 4 precedent).
//
// The file is extracted CLIENT-SIDE via `extractDocument` (Task 4 — imported,
// never reimplemented); only `{ filename, text }` travels to the worker,
// stored verbatim. The headless `submitProof` helper owns the contract so it
// is testable without a DOM renderer.

"use client";

import { useRef, useState } from "react";
import {
  addMilestoneDocument as defaultAddMilestoneDocument,
  type MilestoneDocument,
} from "../../lib/api-milestones.ts";
import {
  extractDocument as defaultExtractDocument,
  UnsupportedDocumentError,
} from "../../lib/extract.ts";

export interface ProofSubmitDeps {
  extractDocument: (
    file: File,
  ) => Promise<{ filename: string; text: string }>;
  addMilestoneDocument: (
    id: string,
    input: { filename: string; text: string },
  ) => Promise<{ document: MilestoneDocument }>;
}

/**
 * Extracts the proof file client-side, then stores `{ filename, text }` on
 * the milestone. Returns the stored filename for the chip list.
 */
export async function submitProof(args: {
  milestoneId: string;
  file: File;
  deps?: ProofSubmitDeps;
}): Promise<{ filename: string }> {
  const deps = args.deps ?? {
    extractDocument: defaultExtractDocument,
    addMilestoneDocument: defaultAddMilestoneDocument,
  };
  const extracted = await deps.extractDocument(args.file);
  await deps.addMilestoneDocument(args.milestoneId, {
    filename: extracted.filename,
    text: extracted.text,
  });
  return { filename: extracted.filename };
}

export interface ProofAttachProps {
  milestoneId: string;
  onAttached: (filename: string) => void;
}

export default function ProofAttach({
  milestoneId,
  onAttached,
}: ProofAttachProps): React.ReactElement {
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick(file: File | undefined): Promise<void> {
    if (!file || busy) return;
    setError(null);
    setBusy(true);
    try {
      const { filename } = await submitProof({ milestoneId, file });
      onAttached(filename);
    } catch (unknown) {
      setError(
        unknown instanceof UnsupportedDocumentError
          ? unknown.message
          : unknown instanceof Error
            ? unknown.message
            : "Could not attach that proof.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        className="clip"
        type="button"
        aria-label="Attach proof"
        disabled={busy}
        onClick={() => fileInput.current?.click()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
        </svg>
      </button>
      <input
        type="file"
        ref={fileInput}
        accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
        hidden
        onChange={(event) => {
          void onPick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      {error ? <span className="add-err">{error}</span> : null}
    </>
  );
}
