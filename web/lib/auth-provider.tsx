"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest } from "./api.ts";
import { clearToken, getToken, setToken } from "./token-store.ts";

// Google sign-in + session guard.
//
// Flow: Google Identity Services (script tag, no SDK dep) yields an ID token;
// we exchange it at the worker (`POST /api/auth/session` → `{ session_token }`)
// and keep the session JWT in `token-store` (`rc-session`). Every later
// `apiRequest` attaches it as a bearer token; a 401 anywhere clears the store
// and emits `auth:unauthorized`, which drops the controller back to anonymous
// and the guard lands on `/login` without a redirect loop.

export type AuthStatus = "loading" | "anonymous" | "authenticated";

export interface AuthProfile {
  email: string;
  name?: string;
}

export interface AuthStateSnapshot {
  status: AuthStatus;
  profile: AuthProfile | null;
}

// --- Google Identity Services ------------------------------------------------

const GIS_SRC = "https://accounts.google.com/gsi/client";

export interface GisCredentialResponse {
  credential?: string;
}

export interface GisIdClient {
  initialize: (options: {
    client_id: string;
    callback: (response: GisCredentialResponse) => void;
  }) => void;
  prompt: () => void;
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
  disableAutoSelect?: () => void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GisIdClient } };
  }
}

// Loads the GIS script exactly once (promise-guarded). Resolves immediately
// when `google.accounts.id` is already present (e.g. mocked in tests).
let gisPromise: Promise<void> | null = null;

export function loadGisScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google sign-in is only available in the browser."));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisPromise) return gisPromise;
  gisPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => {
        gisPromise = null;
        reject(new Error("Google Identity Services failed to load."));
      });
      return;
    }
    const element = document.createElement("script");
    element.src = GIS_SRC;
    element.async = true;
    element.defer = true;
    element.onload = () => resolve();
    element.onerror = () => {
      gisPromise = null;
      reject(
        new Error(
          "Google Identity Services failed to load (https://accounts.google.com/gsi/client).",
        ),
      );
    };
    document.head.appendChild(element);
  });
  return gisPromise;
}

// --- Session profile ---------------------------------------------------------

function base64UrlDecode(segment: string): string {
  const padded =
    segment.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (segment.length % 4)) % 4);
  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf8");
  }
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

// Reads the display profile out of our own session JWT payload (email/name
// claims). Never used for authorization — the worker verifies every call.
export function decodeSessionProfile(token: string): AuthProfile | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const payload = JSON.parse(base64UrlDecode(parts[1])) as {
      email?: unknown;
      name?: unknown;
    };
    if (typeof payload.email !== "string" || payload.email.length === 0) return null;
    if (typeof payload.name === "string" && payload.name.length > 0) {
      return { email: payload.email, name: payload.name };
    }
    return { email: payload.email };
  } catch {
    return null;
  }
}

// --- Framework-free controller -------------------------------------------------

export interface AuthController {
  getSnapshot: () => AuthStateSnapshot;
  subscribe: (listener: () => void) => () => void;
  initFromStorage: () => void;
  attachUnauthorizedListener: () => () => void;
  handleUnauthorized: () => void;
  signInWithCredential: (credential: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => void;
}

export function createAuthState(): AuthController {
  let snapshot: AuthStateSnapshot = { status: "loading", profile: null };
  const listeners = new Set<() => void>();

  function setSnapshot(next: AuthStateSnapshot): void {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function getSnapshot(): AuthStateSnapshot {
    return snapshot;
  }

  function initFromStorage(): void {
    const token = getToken();
    if (!token) {
      setSnapshot({ status: "anonymous", profile: null });
      return;
    }
    const profile = decodeSessionProfile(token);
    if (!profile) {
      clearToken();
      setSnapshot({ status: "anonymous", profile: null });
      return;
    }
    setSnapshot({ status: "authenticated", profile });
  }

  function handleUnauthorized(): void {
    clearToken();
    setSnapshot({ status: "anonymous", profile: null });
  }

  function attachUnauthorizedListener(): () => void {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") {
      return () => {};
    }
    const onUnauthorized = () => handleUnauthorized();
    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized);
  }

  async function signInWithCredential(credential: string): Promise<void> {
    const data = await apiRequest<{ session_token: string }>("POST", "/auth/session", {
      id_token: credential,
    });
    setToken(data.session_token);
    setSnapshot({ status: "authenticated", profile: decodeSessionProfile(data.session_token) });
  }

  async function signInWithGoogle(): Promise<void> {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (!clientId) {
      throw new Error(
        "Google sign-in is not configured: set NEXT_PUBLIC_GOOGLE_CLIENT_ID " +
          "(mirror of the worker GOOGLE_CLIENT_ID) in web/.env.local.",
      );
    }
    await loadGisScript();
    const gis = typeof window !== "undefined" ? window.google?.accounts?.id : undefined;
    if (!gis) {
      throw new Error("Google Identity Services failed to load.");
    }
    const credential = await new Promise<string>((resolve, reject) => {
      try {
        gis.initialize({
          client_id: clientId,
          callback: (response) => {
            if (
              response &&
              typeof response.credential === "string" &&
              response.credential.length > 0
            ) {
              resolve(response.credential);
            } else {
              reject(new Error("Google sign-in returned no credential."));
            }
          },
        });
        gis.prompt();
      } catch (error) {
        reject(error instanceof Error ? error : new Error("Google sign-in failed to start."));
      }
    });
    await signInWithCredential(credential);
  }

  function signOut(): void {
    clearToken();
    if (typeof window !== "undefined") {
      try {
        window.google?.accounts?.id?.disableAutoSelect?.();
      } catch {
        // One-Tap opt-out is best-effort; sign-out already happened above.
      }
    }
    setSnapshot({ status: "anonymous", profile: null });
  }

  return {
    getSnapshot,
    subscribe,
    initFromStorage,
    attachUnauthorizedListener,
    handleUnauthorized,
    signInWithCredential,
    signInWithGoogle,
    signOut,
  };
}

// Module singleton shared by the provider and the login page (so a GIS button
// callback and the guard observe the same session).
let singleton: AuthController | null = null;

export function getAuthController(): AuthController {
  if (!singleton) singleton = createAuthState();
  return singleton;
}

// --- React surface -------------------------------------------------------------

export interface AuthContextValue {
  profile: AuthProfile | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => void;
  status: AuthStatus;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  controller,
}: {
  children: React.ReactNode;
  controller?: AuthController;
}): React.ReactElement {
  const active = useMemo(() => controller ?? getAuthController(), [controller]);

  useEffect(() => {
    active.initFromStorage();
    const detach = active.attachUnauthorizedListener();
    return detach;
  }, [active]);

  const snapshot = useSyncExternalStore(active.subscribe, active.getSnapshot, active.getSnapshot);

  const value = useMemo<AuthContextValue>(
    () => ({
      profile: snapshot.profile,
      signInWithGoogle: () => active.signInWithGoogle(),
      signOut: () => active.signOut(),
      status: snapshot.status,
    }),
    [active, snapshot],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside <AuthProvider>.");
  return value;
}

// --- Route guard -----------------------------------------------------------------
// Renders children only when authenticated; anonymous sessions are pushed to
// `/login` exactly once per anonymous episode (no redirect loop —
// Review Focus #2). `/login` itself is exempt so the sign-in page can render.
export function createLoginRedirector(push: (url: string) => void): {
  redirectIfAnonymous: (status: AuthStatus) => void;
  reset: () => void;
} {
  let redirected = false;
  return {
    redirectIfAnonymous(status: AuthStatus): void {
      if (status !== "anonymous" || redirected) return;
      redirected = true;
      push("/login");
    },
    reset(): void {
      redirected = false;
    },
  };
}

export function RequireAuth({ children }: { children: React.ReactNode }): React.ReactElement | null {
  const { status } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const redirector = useMemo(() => createLoginRedirector((url) => router.push(url)), [router]);

  useEffect(() => {
    if (status === "authenticated") {
      redirector.reset();
      return;
    }
    if (status === "anonymous" && pathname !== "/login") {
      redirector.redirectIfAnonymous(status);
    }
  }, [status, pathname, redirector, router]);

  if (pathname === "/login") return <>{children}</>;
  if (status !== "authenticated") return null;
  return <>{children}</>;
}
