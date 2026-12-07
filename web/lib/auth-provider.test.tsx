// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createAuthState, createLoginRedirector } from "./auth-provider.tsx";
import { setToken, getToken, clearToken } from "./token-store.ts";

// Headless auth tests: drive the framework-free controller + login redirector
// directly (no DOM renderer installed — "no new deps"). `next/navigation` is
// mocked so importing the provider module never touches the App Router.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/routine",
}));

type GisCallback = (response: { credential?: string }) => void;

interface GisMock {
  initialize: (opts: { client_id: string; callback: GisCallback }) => void;
  prompt: () => void;
}

type WindowListener = (event: Event) => void;

interface FakeWindow {
  google?: { accounts: { id: GisMock } };
  addEventListener: (type: string, listener: WindowListener) => void;
  removeEventListener: (type: string, listener: WindowListener) => void;
  dispatchEvent: (event: Event) => boolean;
}

function installFakeWindow(): FakeWindow {
  const listeners = new Map<string, Set<WindowListener>>();
  const fake: FakeWindow = {
    addEventListener: (type, listener) => {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(listener);
    },
    removeEventListener: (type, listener) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: (event) => {
      listeners.get(event.type)?.forEach((listener) => listener(event));
      return true;
    },
  };
  (globalThis as unknown as { window: FakeWindow }).window = fake;
  return fake;
}

function base64Url(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

const SESSION_JWT = [
  base64Url(JSON.stringify({ alg: "HS256" })),
  base64Url(
    JSON.stringify({
      email: "test.user@example.com",
      name: "Test User",
      sub: "google-sub-123",
      exp: 9999999999,
    }),
  ),
  "test-signature",
].join(".");

interface SeenRequest {
  url: string;
  method: unknown;
  body: unknown;
}

const realFetch = globalThis.fetch;
let seen: SeenRequest | null = null;
let capturedCallback: GisCallback | null = null;
let promptCalls = 0;
let capturedClientId: string | null = null;

describe("auth-provider", () => {
  beforeEach(() => {
    clearToken();
    seen = null;
    capturedCallback = null;
    promptCalls = 0;
    capturedClientId = null;
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com";
    const fake = installFakeWindow();
    fake.google = {
      accounts: {
        id: {
          initialize: (opts) => {
            capturedClientId = opts.client_id;
            capturedCallback = opts.callback;
          },
          prompt: () => {
            promptCalls += 1;
          },
        },
      },
    };
    (globalThis as unknown as { fetch: unknown }).fetch = async (
      input: unknown,
      init?: { method?: string; body?: string },
    ): Promise<Response> => {
      seen = { url: String(input), method: init?.method, body: init?.body };
      return Response.json({ session_token: SESSION_JWT }, { status: 200 });
    };
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete (globalThis as unknown as { window?: unknown }).window;
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    clearToken();
  });

  it("signInWithGoogle with mocked GIS callback POSTs { id_token }, stores session_token, status authenticated", async () => {
    const controller = createAuthState();
    expect(controller.getSnapshot().status).toBe("loading");

    const pending = controller.signInWithGoogle();
    await vi.waitFor(() => expect(capturedCallback).not.toBeNull());
    expect(capturedClientId).toBe("test-client.apps.googleusercontent.com");
    expect(promptCalls).toBe(1);

    capturedCallback?.({ credential: "test-id-token" });
    await pending;

    expect(seen?.url).toBe("/api/auth/session");
    expect(seen?.method).toBe("POST");
    expect(JSON.parse(String(seen?.body))).toEqual({ id_token: "test-id-token" });
    expect(getToken()).toBe(SESSION_JWT);
    expect(controller.getSnapshot()).toEqual({
      status: "authenticated",
      profile: { email: "test.user@example.com", name: "Test User" },
    });
  });

  it("dispatched auth:unauthorized clears the token and drops to anonymous", () => {
    const controller = createAuthState();
    setToken(SESSION_JWT);
    controller.initFromStorage();
    expect(controller.getSnapshot().status).toBe("authenticated");

    const detach = controller.attachUnauthorizedListener();
    (globalThis as unknown as { window: FakeWindow }).window.dispatchEvent(
      new CustomEvent("auth:unauthorized"),
    );

    expect(getToken()).toBeNull();
    expect(controller.getSnapshot()).toEqual({ status: "anonymous", profile: null });
    detach();
  });

  it("anonymous guard attempts redirect to /login once; a second render does not re-dispatch", () => {
    const pushes: string[] = [];
    const redirector = createLoginRedirector((url) => {
      pushes.push(url);
    });

    redirector.redirectIfAnonymous("anonymous");
    redirector.redirectIfAnonymous("anonymous");

    expect(pushes).toEqual(["/login"]);
  });
});
