// Image attach: file picker → base64-encoded `ChatImage`s. Limits are gated
// at send time by the chat controller (`validateChatImages`, Review Focus
// #6) — this component only encodes and lists the pending batch.

"use client";

import { useRef } from "react";
import type { ChatImage } from "../../lib/api-chat.ts";

/** Reads one image file as `{ mimeType, data }` (base64, no `data:` prefix). */
export async function encodeImageFile(file: File): Promise<ChatImage> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return { mimeType: file.type || "image/png", data: btoa(binary) };
}

export default function ImageAttach({
  images,
  onChange,
  disabled,
}: {
  images: ChatImage[];
  onChange: (images: ChatImage[]) => void;
  disabled: boolean;
}): React.ReactElement {
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function handleFiles(files: FileList | null): Promise<void> {
    if (!files || files.length === 0) return;
    const encoded = await Promise.all(
      Array.from(files).map((file) => encodeImageFile(file)),
    );
    onChange([...images, ...encoded]);
  }

  return (
    <div
      className="note"
      style={{ margin: "0 14px 8px", display: "flex", flexDirection: "column", gap: 6 }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        disabled={disabled}
        aria-label="Attach images"
        onChange={(event) => {
          void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        className="btn ghost small"
        type="button"
        disabled={disabled}
        aria-label="Attach images"
        onClick={() => inputRef.current?.click()}
      >
        Attach images ({images.length})
      </button>
      {images.length > 0 ? (
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {images.map((image, index) => (
            <li key={`${image.mimeType}-${index}`}>
              image {index + 1}{" "}
              <button
                className="btn ghost small"
                type="button"
                disabled={disabled}
                aria-label={`Remove image ${index + 1}`}
                onClick={() => onChange(images.filter((_, keep) => keep !== index))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
