// First-run gate: a new account has no chronotype yet, so the routine screen
// opens with the profile setup instead of an empty grid. Once saved (or if
// the settings call fails), the grid renders normally.

"use client";

import { useEffect, useState } from "react";
import { getSettings } from "../../lib/api-settings.ts";
import ProfileSetup from "./ProfileSetup.tsx";

type GateState = "loading" | "setup" | "ready";

export default function ProfileGate({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [state, setState] = useState<GateState>("loading");

  useEffect(() => {
    let alive = true;
    getSettings()
      .then(({ settings }) => {
        if (!alive) return;
        setState(settings.chronotype ? "ready" : "setup");
      })
      .catch(() => {
        // Never block the grid on a settings read: it has its own error arm.
        if (alive) setState("ready");
      });
    return () => {
      alive = false;
    };
  }, []);

  if (state === "loading") {
    return <p className="note">Loading…</p>;
  }
  if (state === "setup") {
    return <ProfileSetup onSaved={() => setState("ready")} />;
  }
  return <>{children}</>;
}
