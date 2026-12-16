"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthController, loadGisScript, useAuth } from "../../lib/auth-provider";

// Sign-in screen. The guard (`RequireAuth`) lands anonymous sessions here;
// an already-authenticated visit bounces straight to `/routine`.
export default function LoginPage(): React.ReactElement {
  const { status, signInWithGoogle } = useAuth();
  const router = useRouter();
  const buttonHost = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (status === "authenticated") router.push("/routine");
  }, [status, router]);

  // Official Google button when a client ID is configured; the fallback
  // "Continue with Google" button below covers the unconfigured case.
  useEffect(() => {
    if (!clientId || !buttonHost.current) return;
    const host = buttonHost.current;
    let cancelled = false;
    loadGisScript()
      .then(() => {
        if (cancelled) return;
        const gis = window.google?.accounts?.id;
        if (!gis) return;
        gis.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              setBusy(true);
              getAuthController()
                .signInWithCredential(response.credential)
                .catch((err: unknown) => {
                  setError(err instanceof Error ? err.message : "Sign-in failed.");
                  setBusy(false);
                });
            }
          },
        });
        gis.renderButton(host, { theme: "outline", size: "large", width: 280 });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Sign-in failed to load.");
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  async function handleContinue(): Promise<void> {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-logo" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="4" width="18" height="18" rx="3" />
            <path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
          </svg>
        </div>
        <h2 className="login-title">
          Routine<em>ly</em>
        </h2>
        <p className="login-sub">Sign in with Google to shape and keep your weekly routine.</p>
        {clientId ? (
          <div
            ref={buttonHost}
            style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}
          />
        ) : null}
        <button
          type="button"
          className="btn primary"
          onClick={() => void handleContinue()}
          disabled={busy}
        >
          {busy ? "Signing in…" : "Continue with Google"}
        </button>
        {error ? (
          <p className="login-error" role="alert">
            {error}
          </p>
        ) : null}
        {!clientId ? (
          <p className="login-note">
            Google sign-in is not configured (missing NEXT_PUBLIC_GOOGLE_CLIENT_ID).
          </p>
        ) : null}
      </div>
    </div>
  );
}
