// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { ApiError } from "../../lib/api.ts";
import type { ChatImage, ChatResult } from "../../lib/api-chat.ts";
import { createChatController, shouldSeedModel } from "./ChatPane.tsx";
import { shouldLoadModels } from "./ModelSelector.tsx";

// `next/navigation` is mocked so importing the pane modules never touches the
// App Router (same precedent as `lib/auth-provider.test.tsx`).
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/routine",
}));

// Headless chat tests: the pane's send contract (model + capped history,
// client-side image limits before network, changes → refresh, 429 inline) is
// exercised through the exported framework-free controller — same precedent
// as Task 5's headless grid tests (no DOM renderer installed).

const MODEL_ID = "nvidia/nemotron-3.5-bolt-e4b";

function okResult(reply = "done"): ChatResult {
  return { reply, changes: [] };
}

function mockDeps() {
  return {
    sendChat: vi.fn(
      async (): Promise<ChatResult> => okResult(),
    ),
    refresh: vi.fn(() => {}),
  };
}

function tinyImage(mimeType = "image/png"): ChatImage {
  return { mimeType, data: "aGVsbG8=" };
}

describe("chat-pane", () => {
  it("payload includes the selected model and history capped at 10 (11-entry transcript sends 10)", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    for (let index = 0; index < 11; index++) {
      await chat.send(`message ${index}`);
    }
    expect(deps.sendChat).toHaveBeenCalledTimes(11);

    await chat.send("message 11");
    const last = deps.sendChat.mock.calls[deps.sendChat.mock.calls.length - 1][0] as {
      message: string;
      history: Array<{ role: string; content: string }>;
      model?: string;
    };
    expect(last.model).toBe(MODEL_ID);
    expect(last.message).toBe("message 11");
    // Full UI transcript is kept (12 user turns + 12 replies) …
    expect(chat.getSnapshot().transcript).toHaveLength(24);
    // … but only the last 10 entries travel over the wire.
    expect(last.history).toHaveLength(10);
  });

  it("shows typing state while the server call is in flight", async () => {
    const deps = mockDeps();
    let release!: (result: ChatResult) => void;
    deps.sendChat = vi.fn(
      () => new Promise<ChatResult>((resolve) => { release = resolve; }),
    );
    const chat = createChatController(deps, MODEL_ID);
    const pending = chat.send("slow message");
    expect(chat.getSnapshot().sending).toBe(true);
    release(okResult("finally"));
    await pending;
    expect(chat.getSnapshot().sending).toBe(false);
    expect(chat.getSnapshot().transcript.at(-1)?.content).toBe("finally");
  });

  it("an oversize image is rejected inline and sendChat is NOT called", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("with a big photo", [
      { mimeType: "image/png", data: "x".repeat(1_000_001) },
    ]);
    expect(deps.sendChat).not.toHaveBeenCalled();
    expect(chat.getSnapshot().error).toBeTruthy();
    expect(chat.getSnapshot().transcript).toHaveLength(0);
    expect(chat.getSnapshot().sending).toBe(false);
  });

  it("more than 3 images are rejected before any network call", async () => {
    const deps = mockDeps();
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("four photos", [tinyImage(), tinyImage(), tinyImage(), tinyImage()]);
    expect(deps.sendChat).not.toHaveBeenCalled();
    expect(chat.getSnapshot().error).toBeTruthy();
    expect(chat.getSnapshot().transcript).toHaveLength(0);
  });

  it("a non-empty `changes` list triggers the routine refresh", async () => {
    const deps = mockDeps();
    deps.sendChat = vi.fn(async (): Promise<ChatResult> => ({
      reply: "moved it",
      changes: [{ tool: "move_block", summary: "moved block to Monday 10:00" }],
    }));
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

  it("429 renders an inline error and the composer stays enabled after", async () => {
    const deps = mockDeps();
    deps.sendChat = vi.fn(async (): Promise<ChatResult> => {
      throw new ApiError("rate_limited", 429);
    });
    const chat = createChatController(deps, MODEL_ID);
    await chat.send("busy message");
    const snapshot = chat.getSnapshot();
    expect(snapshot.error).toBeTruthy();
    expect(snapshot.errorStatus).toBe(429);
    // Composer usable again: not stuck sending, transcript untouched.
    expect(snapshot.sending).toBe(false);
    expect(snapshot.transcript).toHaveLength(0);

    deps.sendChat = vi.fn(async (): Promise<ChatResult> => okResult("recovered"));
    const retrying = createChatController(deps, MODEL_ID);
    await retrying.send("after the limit");
    expect(retrying.getSnapshot().transcript.at(-1)?.content).toBe("recovered");
  });
});
