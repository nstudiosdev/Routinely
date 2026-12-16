// Image attach: file picker → base64-encoded `ChatImage`s. Limits are gated
// at send time by the chat controller (`validateChatImages`, Review Focus
// #6) — this component only encodes and lists the pending batch.
//
// It renders inside the composer card as a paperclip chip plus thumbnails, so
// pending attachments are visible before the turn is sent.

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
    <div className="chat-attach">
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
        className="chat-attach-btn"
        type="button"
        disabled={disabled}
        aria-label="Attach images"
        onClick={() => inputRef.current?.click()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21.4 11.1 12.3 20a5.5 5.5 0 0 1-7.8-7.8l9.2-9.1a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.1a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5" />
        </svg>
        {images.length === 0 ? "Attach an image" : `${images.length} attached`}
      </button>
      {images.length > 0 ? (
        <ul className="chat-thumbs">
          {images.map((image, index) => (
            <li key={`${image.mimeType}-${index}`} className="chat-thumb">
              {/* User-owned data URL: next/image adds no value for a base64 blob. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`data:${image.mimeType};base64,${image.data}`}
                alt={`Attachment ${index + 1}`}
              />
              <button
                type="button"
                disabled={disabled}
                aria-label={`Remove image ${index + 1}`}
                onClick={() => onChange(images.filter((_, keep) => keep !== index))}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
