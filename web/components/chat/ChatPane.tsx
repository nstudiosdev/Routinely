// AI chat pane + model selector (Task 6).
//
// The framework-free controller below owns the send contract so it is
// headless-testable (same precedent as Task 5's grid): the full UI transcript
// is kept, but only the last 10 entries travel over the wire; images are
// gated client-side BEFORE any network call (Review Focus #6); a non-empty
// `changes` list calls the Task 5 refresh bus. Server calls run 5–75 s, so
// the user turn is echoed the moment Send is pressed, the response is
// consumed as SSE (Task 14), and the snapshot carries the live `streaming`
// text, the latest `activity` frame (Task 17) and `progress` lines so the
// pane is never silent.

"use client";

import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api.ts";
import {
  MAX_CHAT_HISTORY,
  StreamInterruptedError,
  streamChat as defaultStreamChat,
  validateChatImages,
  type ChatChange,
  type ChatImage,
  type ChatResult,
  type ChatStreamEvent,
  type ChatStreamHandlers,
  type ChatTurn,
  type SendChatInput,
} from "../../lib/api-chat.ts";
import { getSettings } from "../../lib/api-settings.ts";
import { useAuth, type AuthStatus } from "../../lib/auth-provider.tsx";
import { useRoutineRefresh } from "../routine/RefreshProvider.tsx";
import MessageList from "./MessageList.tsx";
import Composer from "./Composer.tsx";
import ModelSelector from "./ModelSelector.tsx";
import ImageAttach from "./ImageAttach.tsx";

export interface ChatMessage extends ChatTurn {
  id: number;
}

export interface ChatPaneSnapshot {
  /** Full UI transcript — never truncated (only the wire body is capped). */
  transcript: ChatMessage[];
  /** Typing state: a server call is in flight. */
  sending: boolean;
  /** TRANSIENT live text of the round — replaced by `done.reply` on finish. */
  streaming: string;
  /**
   * TRANSIENT activity line for the Working row (Task 17): "Calling the
   * assistant… (round N)" / "Running move_block…". Cleared by `done`/`error`.
   */
  activity: string;
  /** Compact tool progress lines ("✓ moved block to Monday 21:00"). */
  progress: string[];
  /** Inline error text (validation, 429, 5xx) — the pane never blanks. */
  error: string | null;
  errorStatus: number | null;
  /** Last `changes` list, for the banner. */
  changes: ChatChange[];
  model: string | null;
}

export interface ChatPaneDeps {
  /** SSE chat call — resolves with the authoritative terminal `done` payload. */
  streamChat: (
    input: SendChatInput,
    handlers: ChatStreamHandlers,
  ) => Promise<ChatResult>;
  /** Task 5's refresh bus — called when `changes` is non-empty. */
  refresh: () => void;
  notify?: (snapshot: ChatPaneSnapshot) => void;
}

export interface ChatPaneController {
  getSnapshot: () => ChatPaneSnapshot;
  setModel: (model: string | null) => void;
  send: (message: string, images?: ChatImage[]) => Promise<void>;
  /** Clears the local transcript and notices; keeps the chosen model. */
  reset: () => void;
  dismissNotices: () => void;
}

const INITIAL_SNAPSHOT: ChatPaneSnapshot = {
  transcript: [],
  sending: false,
  streaming: "",
  activity: "",
  progress: [],
  error: null,
  errorStatus: null,
  changes: [],
  model: null,
};

/**
 * Deltas are the model's RAW output for every round — tool-protocol JSON
 * (`{"tool":…}` / `{"final":…}`) while it is still working, sometimes wrapped
 * in markdown fences or preceded by prose. Protocol-shaped text is kept out of
 * the transient bubble (it is not a reply); the authoritative `done.reply`
 * always replaces whatever was shown.
 */
function isProtocolText(text: string): boolean {
  const trimmed = text.trimStart();
  if (trimmed.startsWith("{") || trimmed.startsWith("[") || trimmed.startsWith("```")) {
    return true;
  }
  // Prose that carries the envelope later in the string is still protocol.
  return /"(tool|final)"\s*:/.test(trimmed);
}

/**
 * Last line of defense for the authoritative reply: if the worker still hands
 * over a protocol-looking string (older worker, odd model output), strip the
 * JSON/fences and keep whatever prose remains so the user never reads a tool
 * envelope as an answer.
 */
function sanitizeReply(reply: string): string {
  if (!isProtocolText(reply)) return reply;
  const stripped = reply
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\{[\s\S]*?(?:\}|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > 0 ? stripped : "I couldn't finish that request cleanly — please rephrase it.";
}

/**
 * Maps a Task 16 activity frame to the Working-row line. `null` means the
 * event carries no activity (delta/tool/done/error are handled elsewhere and
 * unknown types are ignored by the parser). `phase` is open-ended so a future
 * worker phase still produces a readable line instead of a bare pulse.
 */
function activityFor(event: ChatStreamEvent): string | null {
  switch (event.type) {
    case "progress":
      return event.phase === "calling_model"
        ? `Calling the assistant… (round ${event.round})`
        : `Working… (round ${event.round})`;
    case "tool_start":
      return `Running ${event.tool}…`;
    default:
      return null;
  }
}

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

    reset: (): void => {
      // In-flight rounds still call back; a reset mid-round would re-populate
      // the cleared transcript when they settle.
      if (snapshot.sending) return;
      emit({ ...INITIAL_SNAPSHOT, model: snapshot.model });
    },

    send: async (message: string, images: ChatImage[] = []): Promise<void> => {
      if (snapshot.sending) return;

      // Client-side gates BEFORE any network call (Review Focus #6). The
      // rejected message is not echoed: `Composer` keeps it in the input.
      const imageError = validateChatImages(images);
      if (imageError !== null) {
        emit({ ...snapshot, error: imageError, errorStatus: null });
        return;
      }

      // The wire body carries at most the last 10 transcript entries — the
      // optimistic user turn is appended AFTER this, so it never doubles up.
      const history: ChatTurn[] = snapshot.transcript
        .slice(-MAX_CHAT_HISTORY)
        .map(({ role, content }) => ({ role, content }));

      // Optimistic echo (Task 14): the turn lands before the network call, so
      // a 30–60 s tool loop can never leave the log blank.
      const userTurn: ChatMessage = { id: nextId, role: "user", content: message };
      nextId += 1;
      emit({
        ...snapshot,
        transcript: [...snapshot.transcript, userTurn],
        sending: true,
        streaming: "",
        activity: "",
        progress: [],
        error: null,
        errorStatus: null,
        changes: [],
      });

      // Raw round output; only `done.reply` is authoritative.
      let streamed = "";
      try {
        const result = await deps.streamChat(
          {
            message,
            history,
            ...(snapshot.model === null ? {} : { model: snapshot.model }),
            ...(images.length === 0 ? {} : { images }),
          },
          {
            onDelta: (text) => {
              streamed += text;
              emit({
                ...snapshot,
                streaming: isProtocolText(streamed) ? "" : streamed,
              });
            },
            onTool: ({ summary }) => {
              emit({
                ...snapshot,
                progress: [...snapshot.progress, `✓ ${summary}`],
              });
            },
            onEvent: (event) => {
              // Task 17: Task 16's progress/tool_start frames keep a long tool
              // run visible. Observation only — never authoritative content.
              const activity = activityFor(event);
              if (activity !== null) emit({ ...snapshot, activity });
            },
          },
        );

        // `done.reply` / `done.changes` are authoritative: the transient text
        // and progress lines are dropped, never merged into the final turn.
        const replyTurn: ChatMessage = {
          id: nextId,
          role: "assistant",
          content: sanitizeReply(result.reply),
        };
        nextId += 1;
        emit({
          ...snapshot,
          sending: false,
          streaming: "",
          activity: "",
          progress: [],
          transcript: [...snapshot.transcript, replyTurn],
          changes: result.changes,
          error: null,
          errorStatus: null,
        });
        if (result.changes.length > 0) deps.refresh();
      } catch (error) {
        if (error instanceof StreamInterruptedError) {
          // Network cut: keep the partial text so nothing shown disappears.
          const partial = isProtocolText(streamed) ? "" : streamed;
          const transcript =
            partial.length === 0
              ? snapshot.transcript
              : [
                  ...snapshot.transcript,
                  { id: nextId++, role: "assistant" as const, content: partial },
                ];
          emit({
            ...snapshot,
            sending: false,
            streaming: "",
            activity: "",
            progress: [],
            transcript,
            error: error.message,
            errorStatus: null,
          });
          return;
        }

        // Terminal failure: deltas were transient display data — discard them
        // and keep the user's turn so the message is never lost.
        const { text, status } = errorFor(error);
        emit({
          ...snapshot,
          sending: false,
          streaming: "",
          activity: "",
          progress: [],
          error: text,
          errorStatus: status,
        });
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
  const [draft, setDraft] = useState("");
  const [focusTick, setFocusTick] = useState(0);
  const [controller] = useState<ChatPaneController>(() =>
    createChatController({
      streamChat: defaultStreamChat,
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
    // A settled send clears the draft and attachments; a failure keeps both so
    // the user can retry or remove them.
    if (controller.getSnapshot().error === null) {
      setDraft("");
      setImages([]);
    }
  }

  function handleNewChat(): void {
    controller.reset();
    setDraft("");
    setImages([]);
  }

  const canReset =
    snapshot.transcript.length > 0 && !snapshot.sending;

  return (
    <>
      <div className="chat-toolbar">
        <ModelSelector
          value={snapshot.model}
          onSelect={(model) => controller.setModel(model)}
        />
        {canReset ? (
          <button
            type="button"
            className="chat-new"
            onClick={handleNewChat}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            New chat
          </button>
        ) : null}
      </div>
      <MessageList
        transcript={snapshot.transcript}
        sending={snapshot.sending}
        streaming={snapshot.streaming}
        activity={snapshot.activity}
        progress={snapshot.progress}
        changes={snapshot.changes}
        onDismissChanges={() => controller.dismissNotices()}
        onSuggestion={(prompt) => {
          setDraft(prompt);
          setFocusTick((tick) => tick + 1);
        }}
      />
      {snapshot.error !== null ? (
        <div role="alert" className="chat-note">
          <p>{snapshot.error}</p>
          <button type="button" onClick={() => controller.dismissNotices()}>
            Dismiss
          </button>
        </div>
      ) : null}
      <Composer
        value={draft}
        onChange={setDraft}
        sending={snapshot.sending}
        onSend={(message) => void handleSend(message)}
        focusSignal={focusTick}
        attachments={
          <ImageAttach images={images} onChange={setImages} disabled={snapshot.sending} />
        }
      />
    </>
  );
}
