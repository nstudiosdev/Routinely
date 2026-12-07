// AI chat pane + model selector (Task 6).
//
// The framework-free controller below owns the send contract so it is
// headless-testable (same precedent as Task 5's grid): the full UI transcript
// is kept, but only the last 10 entries travel over the wire; images are
// gated client-side BEFORE any network call (Review Focus #6); a non-empty
// `changes` list calls the Task 5 refresh bus. Server calls run 5–75 s, so
// the snapshot carries typing (`sending`) state; 429 surfaces inline and the
// composer stays enabled after.

"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api.ts";
import {
  MAX_CHAT_HISTORY,
  sendChat as defaultSendChat,
  validateChatImages,
  type ChatChange,
  type ChatImage,
  type ChatResult,
  type ChatTurn,
  type SendChatInput,
} from "../../lib/api-chat.ts";
import { getSettings } from "../../lib/api-settings.ts";
import { useAuth, type AuthStatus } from "../../lib/auth-provider.tsx";
import { useRoutineRefresh } from "../routine/RefreshProvider.tsx";
import MessageList from "./MessageList.tsx";
import Composer from "./Composer.tsx";
import ModelSelector from "./ModelSelector.tsx";
import ChangesBanner from "./ChangesBanner.tsx";
import ImageAttach from "./ImageAttach.tsx";

export interface ChatMessage extends ChatTurn {
  id: number;
}

export interface ChatPaneSnapshot {
  /** Full UI transcript — never truncated (only the wire body is capped). */
  transcript: ChatMessage[];
  /** Typing state: a server call is in flight. */
  sending: boolean;
  /** Inline error text (validation, 429, 5xx) — the pane never blanks. */
  error: string | null;
  errorStatus: number | null;
  /** Last `changes` list, for the banner. */
  changes: ChatChange[];
  model: string | null;
}

export interface ChatPaneDeps {
  sendChat: (input: SendChatInput) => Promise<ChatResult>;
  /** Task 5's refresh bus — called when `changes` is non-empty. */
  refresh: () => void;
  notify?: (snapshot: ChatPaneSnapshot) => void;
}

export interface ChatPaneController {
  getSnapshot: () => ChatPaneSnapshot;
  setModel: (model: string | null) => void;
  send: (message: string, images?: ChatImage[]) => Promise<void>;
  dismissNotices: () => void;
}

const INITIAL_SNAPSHOT: ChatPaneSnapshot = {
  transcript: [],
  sending: false,
  error: null,
  errorStatus: null,
  changes: [],
  model: null,
};

function statusOf(error: unknown): number | null {
  return error instanceof ApiError ? error.status : null;
}

function errorFor(error: unknown): { text: string; status: number | null } {
  const status = statusOf(error);
  if (status === 429) {
    return {
      text: "Rate limited — the assistant is busy. Wait a minute, then try again.",
      status,
    };
  }
  if (error instanceof Error && error.message.length > 0) {
    return { text: error.message, status };
  }
  return { text: "The assistant failed — please try again.", status };
}

export function createChatController(
  deps: ChatPaneDeps,
  initialModel: string | null = null,
): ChatPaneController {
  let nextId = 1;
  let snapshot: ChatPaneSnapshot = { ...INITIAL_SNAPSHOT, model: initialModel };

  function emit(next: ChatPaneSnapshot): void {
    snapshot = next;
    deps.notify?.(snapshot);
  }

  return {
    getSnapshot: () => snapshot,

    setModel: (model: string | null): void => {
      emit({ ...snapshot, model });
    },

    dismissNotices: (): void => {
      emit({ ...snapshot, error: null, errorStatus: null, changes: [] });
    },

    send: async (message: string, images: ChatImage[] = []): Promise<void> => {
      if (snapshot.sending) return;

      // Client-side gates BEFORE any network call (Review Focus #6).
      const imageError = validateChatImages(images);
      if (imageError !== null) {
        emit({ ...snapshot, error: imageError, errorStatus: null });
        return;
      }

      // The wire body carries at most the last 10 transcript entries.
      const history: ChatTurn[] = snapshot.transcript
        .slice(-MAX_CHAT_HISTORY)
        .map(({ role, content }) => ({ role, content }));
      emit({ ...snapshot, sending: true, error: null, errorStatus: null });
      try {
        const result = await deps.sendChat({
          message,
          history,
          ...(snapshot.model === null ? {} : { model: snapshot.model }),
          ...(images.length === 0 ? {} : { images }),
        });
        const userTurn: ChatMessage = { id: nextId, role: "user", content: message };
        nextId += 1;
        const replyTurn: ChatMessage = {
          id: nextId,
          role: "assistant",
          content: result.reply,
        };
        nextId += 1;
        emit({
          ...snapshot,
          sending: false,
          transcript: [...snapshot.transcript, userTurn, replyTurn],
          changes: result.changes,
          error: null,
          errorStatus: null,
        });
        if (result.changes.length > 0) deps.refresh();
      } catch (error) {
        const { text, status } = errorFor(error);
        emit({ ...snapshot, sending: false, error: text, errorStatus: status });
      }
    },
  };
}

/**
 * Prefetch gate: the stored model preference is fetched only when signed in.
 * Anonymous mounts must make ZERO `getSettings` calls (no 401 console noise).
 */
export function shouldSeedModel(status: AuthStatus): boolean {
  return status === "authenticated";
}

export default function ChatPane(): React.ReactElement {
  const { status } = useAuth();
  const { refresh } = useRoutineRefresh();
  const [snapshot, setSnapshot] = useState<ChatPaneSnapshot>(INITIAL_SNAPSHOT);
  const [images, setImages] = useState<ChatImage[]>([]);
  const [controller] = useState<ChatPaneController>(() =>
    createChatController({
      sendChat: defaultSendChat,
      refresh,
      notify: (next) => setSnapshot(next),
    }),
  );

  // The stored model preference seeds the selector; the selector persists
  // later changes via `putSettings` (hours + model merged — Task 9 reuses).
  // Gated on auth: anonymous mounts skip the fetch entirely.
  useEffect(() => {
    if (!shouldSeedModel(status)) return;
    let cancelled = false;
    void getSettings().then(
      ({ settings }) => {
        if (!cancelled && typeof settings.model === "string") {
          controller.setModel(settings.model);
        }
      },
      () => {
        // Offline settings read: the selector falls back to the registry
        // default; the pane still sends without an explicit model.
      },
    );
    return () => {
      cancelled = true;
    };
  }, [controller, status]);

  async function handleSend(message: string): Promise<void> {
    await controller.send(message, images);
    // Keep attachments on failure so the user can retry or remove them.
    if (controller.getSnapshot().error === null) setImages([]);
  }

  return (
    <>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 14px 0",
        }}
      >
        <ModelSelector
          value={snapshot.model}
          onSelect={(model) => controller.setModel(model)}
        />
      </div>
      <ChangesBanner
        changes={snapshot.changes}
        onDismiss={() => controller.dismissNotices()}
      />
      <MessageList transcript={snapshot.transcript} sending={snapshot.sending} />
      {snapshot.error !== null ? (
        <div role="alert" className="add-err" style={{ margin: "0 14px 8px" }}>
          {snapshot.error}{" "}
          <button type="button" onClick={() => controller.dismissNotices()}>
            Dismiss
          </button>
        </div>
      ) : null}
      <ImageAttach images={images} onChange={setImages} disabled={snapshot.sending} />
      <Composer sending={snapshot.sending} onSend={(message) => void handleSend(message)} />
    </>
  );
}
