import { describe, expect, it } from "vitest";
import { sseResponse } from "../src/routes/chat";

// Task 16-C: the SSE transport's own contract, tested without the model/DB —
// a canceled consumer must never reject `start` (the live
// ERR_INCOMPLETE_CHUNKED_ENCODING), a waiting stream must stay alive with
// `: ping` comment frames, and a post-start throw must become ONE terminal
// error event followed by a clean close.

const decoder = new TextDecoder();

/** Rejects (instead of hanging the suite) when a frame never arrives. */
function deadline<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`timed out waiting for ${label}`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** A manual gate so a frame can be enqueued only when the test says so. */
function gate(): { wait: Promise<void>; open: () => void } {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { wait, open };
}

describe("sseResponse", () => {
  it("emits `: ping` comment frames while the work is waiting", async () => {
    const hold = gate();
    // 5 ms interval keeps the test in milliseconds; production is 10 s.
    const response = sseResponse(async (emit) => {
      emit({ type: "delta", text: "first" });
      await hold.wait;
      emit({ type: "delta", text: "after-wait" });
    }, 5);

    const reader = response.body!.getReader();
    let text = "";
    while (!text.includes(": ping")) {
      const { value, done } = await deadline(reader.read(), 1_000, "a ping frame");
      expect(done).toBe(false);
      text += decoder.decode(value, { stream: true });
    }
    expect(text).toContain(": ping\n\n");

    // The stream is still usable after a ping — real data follows.
    hold.open();
    let rest = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      rest += decoder.decode(value, { stream: true });
    }
    expect(rest).toContain('"delta"');
  });

  it("never rejects when the consumer cancels (enqueue/close are guarded)", async () => {
    const hold = gate();
    const response = sseResponse(async (emit) => {
      emit({ type: "delta", text: "before" });
      await hold.wait;
      // Browser tab closed / proxy dropped: this enqueue MUST be swallowed.
      emit({ type: "delta", text: "after-cancel" });
    }, 5);

    const reader = response.body!.getReader();
    await reader.read();
    await reader.cancel("client went away");
    hold.open();

    // Give the still-running work time to attempt enqueue and close. An
    // unguarded enqueue/close would reject `start` and fail the suite with an
    // unhandled rejection — reaching the end IS the assertion.
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(true).toBe(true);
  });

  it("turns a post-start throw into one error frame, then closes", async () => {
    const response = sseResponse(async (emit) => {
      emit({ type: "delta", text: "partial" });
      throw new Error("boom");
    }, 1_000);

    const body = await response.text();
    expect(body).toContain('data: {"type":"delta","text":"partial"}');
    expect(body.trimEnd().endsWith('data: {"type":"error","message":"chat_failed"}')).toBe(
      true,
    );
  });
});
