// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { ApiError } from "../../lib/api.ts";
import {
  StreamInterruptedError,
  streamChat,
  type ChatChange,
  type ChatImage,
  type ChatResult,
  type ChatStreamEvent,
  type ChatStreamHandlers,
  type SendChatInput,
} from "../../lib/api-chat.ts";
import { clearToken, getToken, setToken } from "../../lib/token-store.ts";
import { createChatController, shouldSeedModel } from "./ChatPane.tsx";
import { shouldLoadModels } from "./ModelSelector.tsx";

// `next/navigation` is mocked so importing the pane modules never touches the
// App Router (same precedent as `lib/auth-provider.test.tsx`).
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/routine",
}));

// Headless chat tests: the pane's send contract (optimistic echo, streaming
// consumption, model + capped history, client-side image limits before
// network, changes → refresh, 429 inline) is exercised through the exported
// framework-free controller — same precedent as Task 5's headless grid tests
// (no DOM renderer installed).

const MODEL_ID = "nvidia/nemotron-3.5-bolt-e4b";

function okResult(reply = "done"): ChatResult {
  return { reply, changes: [] };
}

function mockDeps() {
  return {
    streamChat: vi.fn(
      async (
        _input: SendChatInput,
        _handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => okResult(),
    ),
    refresh: vi.fn(() => {}),
  };
}

function tinyImage(mimeType = "image/png"): ChatImage {
  return { mimeType, data: "aGVsbG8=" };
}

describe("chat-pane", () => {
  it("echoes the user turn optimistically and reports typing before the call resolves", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.streamChat = vi.fn(
      (
        _input: SendChatInput,
        _handlers: ChatStreamHandlers,
      ): Promise<ChatResult> =>
        new Promise<ChatResult>((resolve) => {
          release = resolve;
        }),
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("slow message");

    // Synchronously (before the promise settles) the turn is already visible.
    expect(chat.getSnapshot().sending).toBe(true);
    expect(chat.getSnapshot().transcript.map((turn) => turn.content)).toEqual([
      "slow message",
    ]);

    release(okResult("finally"));
    await pending;
    expect(chat.getSnapshot().sending).toBe(false);
    expect(chat.getSnapshot().transcript.at(-1)?.content).toBe("finally");
  });

  it("payload includes the selected model and history capped at 10 (11-entry transcript sends 10)", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    for (let index = 0; index < 11; index++) {
      await chat.send(`message ${index}`);
    }
    expect(deps.streamChat).toHaveBeenCalledTimes(11);

    await chat.send("message 11");
    const last = deps.streamChat.mock.calls[deps.streamChat.mock.calls.length - 1][0];
    expect(last.model).toBe(MODEL_ID);
    expect(last.message).toBe("message 11");
    // Full UI transcript is kept (12 user turns + 12 replies) …
    expect(chat.getSnapshot().transcript).toHaveLength(24);
    // … but only the last 10 entries travel over the wire.
    expect(last.history).toHaveLength(10);
  });

  it("streamed deltas fill the live bubble and `done.reply` replaces them", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.streamChat = vi.fn(
      (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onDelta?.("Hel");
        handlers.onDelta?.("lo");
        return new Promise<ChatResult>((resolve) => {
          release = resolve;
        });
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("say hi");
    expect(chat.getSnapshot().streaming).toBe("Hello");

    // Deltas are TRANSIENT: the terminal `done.reply` is authoritative.
    release({ reply: "Hello — the authoritative reply.", changes: [] });
    await pending;
    const snapshot = chat.getSnapshot();
    expect(snapshot.streaming).toBe("");
    expect(snapshot.transcript.at(-1)?.content).toBe("Hello — the authoritative reply.");
  });

  it("tool events append compact progress lines while the round runs", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.streamChat = vi.fn(
      (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onTool?.({ tool: "move_block", summary: "moved block to Monday 21:00" });
        return new Promise<ChatResult>((resolve) => {
          release = resolve;
        });
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("move my block");
    expect(chat.getSnapshot().progress).toEqual(["✓ moved block to Monday 21:00"]);

    release({
      reply: "Moved it.",
      changes: [{ tool: "move_block", summary: "moved block to Monday 21:00" }],
    });
    await pending;
    expect(chat.getSnapshot().progress).toEqual([]);
    expect(chat.getSnapshot().changes).toEqual([
      { tool: "move_block", summary: "moved block to Monday 21:00" },
    ]);
  });

  it("progress events update the live activity line and `done` clears it", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.streamChat = vi.fn(
      (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onEvent?.({ type: "progress", phase: "calling_model", round: 2 });
        return new Promise<ChatResult>((resolve) => {
          release = resolve;
        });
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("generate my week");
    expect(chat.getSnapshot().sending).toBe(true);
    expect(chat.getSnapshot().activity).toBe("Calling the assistant… (round 2)");

    release(okResult("Here is your week."));
    await pending;
    // Task 16's `needs_questions` path ends with a `tool_start` and NO tool
    // completion frame: `done` must still clear the activity, never leave
    // "Running generate_routine…" stuck on screen.
    expect(chat.getSnapshot().activity).toBe("");
  });

  it("tool_start shows a running line that `done` clears even with no completion frame", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.streamChat = vi.fn(
      (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onEvent?.({ type: "tool_start", tool: "generate_routine" });
        return new Promise<ChatResult>((resolve) => {
          release = resolve;
        });
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("make me a routine");
    // `needs_questions` emits tool_start but no `tool` completion event.
    expect(chat.getSnapshot().activity).toBe("Running generate_routine…");

    release(okResult("What time do you wake up?"));
    await pending;
    expect(chat.getSnapshot().activity).toBe("");
  });

  it("activity clears when the round fails", async () => {
    const deps = mockDeps();
    deps.streamChat = vi.fn(
      async (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onEvent?.({ type: "tool_start", tool: "reset_routine" });
        throw new ApiError("chat_failed", 502);
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("clear everything");
    const snapshot = chat.getSnapshot();
    expect(snapshot.sending).toBe(false);
    expect(snapshot.activity).toBe("");
    expect(snapshot.error).toBeTruthy();
  });

  it("streamChat surfaces progress/tool_start to onEvent and ignores comment and unknown frames", async () => {
    const realFetch = globalThis.fetch as typeof fetch;
    try {
      const frames = [
        // `: ping` keep-alives carry no `data:` line and must be skipped.
        ": ping\n\n",
        'data: {"type":"progress","phase":"calling_model","round":3}\n\n',
        'data: {"type":"tool_start","tool":"reset_routine"}\n\n',
        // Forward-compatible: an event type this client does not know yet.
        'data: {"type":"future_event","payload":{"x":1}}\n\n',
        'data: {"type":"done","reply":"cleared","changes":[],"stopped":false}\n\n',
      ];
      globalThis.fetch = (async () =>
        new Response(frames.join(""), {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        })) as typeof fetch;

      const seen: ChatStreamEvent[] = [];
      const result = await streamChat(
        { message: "reset it" },
        { onEvent: (event) => seen.push(event) },
      );
      expect(seen.map((event) => event.type)).toEqual([
        "progress",
        "tool_start",
        "done",
      ]);
      expect(seen[0]).toEqual({ type: "progress", phase: "calling_model", round: 3 });
      expect(seen[1]).toEqual({ type: "tool_start", tool: "reset_routine" });
      expect(result).toEqual({ reply: "cleared", changes: [] });
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("an interrupted stream keeps the partial text and surfaces the cut", async () => {
    const deps = mockDeps();
    deps.streamChat = vi.fn(
      async (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onDelta?.("Partial answer");
        handlers.onEvent?.({ type: "progress", phase: "calling_model", round: 2 });
        throw new StreamInterruptedError();
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("answer me");
    const snapshot = chat.getSnapshot();
    expect(snapshot.sending).toBe(false);
    expect(snapshot.streaming).toBe("");
    expect(snapshot.activity).toBe("");
    expect(snapshot.transcript.map((turn) => turn.content)).toEqual([
      "answer me",
      "Partial answer",
    ]);
    expect(snapshot.error).toMatch(/interrupted/i);
  });

  it("a terminal error discards the streamed text but keeps the user turn", async () => {
    const deps = mockDeps();
    deps.streamChat = vi.fn(
      async (
        _input: SendChatInput,
        handlers: ChatStreamHandlers,
      ): Promise<ChatResult> => {
        handlers.onDelta?.("noise that must not survive");
        throw new ApiError("rate_limited", 429);
      },
    );
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("busy message");
    const snapshot = chat.getSnapshot();
    expect(snapshot.error).toBeTruthy();
    expect(snapshot.errorStatus).toBe(429);
    expect(snapshot.streaming).toBe("");
    expect(snapshot.transcript.map((turn) => turn.content)).toEqual(["busy message"]);
    expect(snapshot.sending).toBe(false);
  });

  it("streamChat parses SSE frames split across chunk boundaries and mirrors the 401 auth contract", async () => {
    const realFetch = globalThis.fetch as typeof fetch;
    try {
      setToken("task-14-token");
      const frames = [
        // Frame split mid-JSON: must not be parsed until `\n\n` arrives.
        'data: {"type":"delta","text":"Hi',
        ' there"}\n',
        '\ndata: {"type":"tool","tool":"move_block","summary":"moved block to Monday 21:00"}\n\n',
        'data: {"type":"done","reply":"Hi there","changes":[],"stopped":false}\n\n',
      ];
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          for (const frame of frames) controller.enqueue(encoder.encode(frame));
          controller.close();
        },
      });
      let seen: Headers | null = null;
      globalThis.fetch = (async (_url: string, init?: RequestInit) => {
        seen = new Headers(init?.headers);
        return new Response(body, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }) as typeof fetch;

      const deltas: string[] = [];
      const tools: ChatChange[] = [];
      const result = await streamChat(
        { message: "move it" },
        {
          onDelta: (text) => deltas.push(text),
          onTool: (change) => tools.push(change),
        },
      );
      expect(seen !== null && (seen as Headers).get("Authorization")).toBe(
        "Bearer task-14-token",
      );
      expect(deltas.join("")).toBe("Hi there");
      expect(tools).toEqual([
        { tool: "move_block", summary: "moved block to Monday 21:00" },
      ]);
      expect(result).toEqual({ reply: "Hi there", changes: [] });

      // 401: same contract as `api.ts` — clear the token, emit `auth:unauthorized`.
      const events: string[] = [];
      (globalThis as unknown as { window: unknown }).window = {
        dispatchEvent(event: { type: string }): boolean {
          events.push(event.type);
          return true;
        },
      };
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ error: "unauthorized" }), {
          status: 401,
        })) as typeof fetch;
      await expect(streamChat({ message: "x" })).rejects.toMatchObject({ status: 401 });
      expect(getToken()).toBeNull();
      expect(events).toEqual(["auth:unauthorized"]);
    } finally {
      globalThis.fetch = realFetch;
      delete (globalThis as unknown as { window?: unknown }).window;
      clearToken();
    }
  });

  it("streamChat opts into the SSE transport: the wire body carries `stream: true`", async () => {
    const realFetch = globalThis.fetch as typeof fetch;
    try {
      let sent: Record<string, unknown> | null = null;
      globalThis.fetch = (async (_url: string, init?: RequestInit) => {
        sent = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(
          'data: {"type":"done","reply":"ok","changes":[],"stopped":false}\n\n',
          { status: 200, headers: { "content-type": "text/event-stream" } },
        );
      }) as typeof fetch;

      await streamChat({ message: "stream please" });
      // Without this flag the worker answers plain JSON and `streamChat`
      // would see no `data:` frames at all.
      expect((sent as unknown as Record<string, unknown>).stream).toBe(true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("an in-stream error event maps rate_limited to 429 and any other message to 502", async () => {
    const realFetch = globalThis.fetch as typeof fetch;
    const streamRejecting = (message: string) => async () =>
      new Response(`data: {"type":"error","message":"${message}"}\n\n`, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    try {
      // Headers are already committed on an SSE body, so the event message is
      // the only failure signal — the 429 contract must survive it intact.
      globalThis.fetch = streamRejecting("rate_limited") as unknown as typeof fetch;
      await expect(streamChat({ message: "busy" })).rejects.toMatchObject({
        status: 429,
        message: "rate_limited",
      });

      globalThis.fetch = streamRejecting("chat_failed") as unknown as typeof fetch;
      await expect(streamChat({ message: "boom" })).rejects.toMatchObject({
        status: 502,
        message: "chat_failed",
      });
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("an oversize image is rejected inline and streamChat is NOT called", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("with a big photo", [
      { mimeType: "image/png", data: "x".repeat(1_000_001) },
    ]);
    expect(deps.streamChat).not.toHaveBeenCalled();
    expect(chat.getSnapshot().error).toBeTruthy();
    expect(chat.getSnapshot().transcript).toHaveLength(0);
    expect(chat.getSnapshot().sending).toBe(false);
  });

  it("more than 3 images are rejected before any network call", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("four photos", [tinyImage(), tinyImage(), tinyImage(), tinyImage()]);
    expect(deps.streamChat).not.toHaveBeenCalled();
    expect(chat.getSnapshot().error).toBeTruthy();
    expect(chat.getSnapshot().transcript).toHaveLength(0);
  });

  it("a non-empty `changes` list triggers the routine refresh", async () => {
    const deps = mockDeps();
    deps.streamChat = vi.fn(
      async (): Promise<ChatResult> => ({
        reply: "moved it",
        changes: [{ tool: "move_block", summary: "moved block to Monday 10:00" }],
      }),
    );
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("move standup earlier");
    expect(deps.refresh).toHaveBeenCalledTimes(1);
    expect(chat.getSnapshot().changes).toEqual([
      { tool: "move_block", summary: "moved block to Monday 10:00" },
    ]);
  });

  it("an empty `changes` list does NOT refresh", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("hello");
    expect(deps.refresh).not.toHaveBeenCalled();
  });

  it("anonymous mount makes zero prefetch calls; authenticated still seeds", () => {
    expect(shouldSeedModel("anonymous")).toBe(false);
    expect(shouldLoadModels("anonymous")).toBe(false);
    expect(shouldSeedModel("authenticated")).toBe(true);
    expect(shouldLoadModels("authenticated")).toBe(true);
  });
});
