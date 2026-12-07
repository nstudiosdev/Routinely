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
    <div className="view" style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
      <div
        style={{
          background: "var(--card)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          padding: "32px",
          maxWidth: 360,
          width: "100%",
          textAlign: "center",
        }}
      >
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Routine Creator</h2>
        <p className="note" style={{ marginBottom: 20 }}>
          Sign in with Google to manage your weekly routine.
        </p>
        {clientId ? <div ref={buttonHost} style={{ display: "flex", justifyContent: "center" }} /> : null}
        <button
          type="button"
          className="btn primary"
          onClick={() => void handleContinue()}
          disabled={busy}
          style={{ marginTop: clientId ? 12 : 0, width: "100%" }}
        >
          {busy ? "Signing in…" : "Continue with Google"}
        </button>
        {error ? (
          <p className="note" role="alert" style={{ color: "var(--danger, #e5484d)", marginTop: 12 }}>
            {error}
          </p>
        ) : null}
        {!clientId ? (
          <p className="note" style={{ marginTop: 12 }}>
            Google sign-in is not configured (missing NEXT_PUBLIC_GOOGLE_CLIENT_ID).
          </p>
        ) : null}
      </div>
    </div>
  );
}
