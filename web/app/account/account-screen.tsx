// Account screen: profile (identity from `useAuth`), available-hours settings
// (pre-filled from `getSettings`, saved via `putSettings`), and sign-out.
//
// The framework-free controller below owns the load/save/logout contract so
// it is headless-testable (same precedent as Task 5's grid and Task 6's chat:
// no DOM renderer installed). The hours/model merge lives in
// `lib/api-settings.ts` (Task 6, already tested) — the screen passes BOTH
// hours edges on every save and never touches `model`, so the stored model
// survives an hours-only change inside `putSettings`.
//
// Mockup carries the visuals (`#view-settings`: `.panel` Account card,
// `.frame` avatar + meta, ghost "Sign out"); the hours panel below reuses the
// same `.panel`/`.field` tokens with strict `HH:MM` inputs (Global
// Constraints).

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type AuthProfile } from "../../lib/auth-provider.tsx";
import {
  getSettings as defaultGetSettings,
  putSettings as defaultPutSettings,
  type ChatSettings,
  type PutSettingsPatch,
} from "../../lib/api-settings.ts";
import ProfileSetup from "../../components/routine/ProfileSetup.tsx";

export interface AccountSnapshot {
  email: string;
  name?: string;
  /** Hours inputs, pre-filled from `getSettings` ("" when nothing stored). */
  start: string;
  end: string;
  loading: boolean;
  saving: boolean;
  /** Inline error text — the screen never blanks. */
  error: string | null;
  /** True after a successful save round-trip (cleared on the next edit). */
  saved: boolean;
  loggedOut: boolean;
}

export interface AccountDeps {
  getSettings: () => Promise<{ settings: ChatSettings }>;
  putSettings: (patch: PutSettingsPatch) => Promise<unknown>;
  signOut: () => void;
  push: (url: string) => void;
  notify?: (snapshot: AccountSnapshot) => void;
}

export interface AccountController {
  getSnapshot: () => AccountSnapshot;
  setProfile: (profile: AuthProfile | null) => void;
  load: () => Promise<void>;
  setHours: (start: string, end: string) => void;
  save: () => Promise<void>;
  logout: () => void;
  dismissNotices: () => void;
}

// Strict zero-padded 24-hour clock — mirrors the worker `hhmmSchema`
// (`^\d{2}:\d{2}$`, 'must be "HH:MM"'); an inverted window is harmless
// server-side, so only the shape is gated here.
const HHMM = /^\d{2}:\d{2}$/;

export function isValidHoursEdge(value: string): boolean {
  if (!HHMM.test(value)) return false;
  const [hour, minute] = value.split(":").map(Number);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

function errorText(error: unknown): string {
  if (error instanceof Error && error.message.length > 0) return error.message;
  return "Something went wrong — please try again.";
}

export function createAccountController(
  profile: AuthProfile | null,
  deps: AccountDeps,
): AccountController {
  let snapshot: AccountSnapshot = {
    email: profile?.email ?? "",
    name: profile?.name,
    start: "",
    end: "",
    loading: true,
    saving: false,
    error: null,
    saved: false,
    loggedOut: false,
  };

  function emit(next: AccountSnapshot): void {
    snapshot = next;
    deps.notify?.(snapshot);
  }

  return {
    getSnapshot: () => snapshot,

    setProfile: (next: AuthProfile | null): void => {
      emit({ ...snapshot, email: next?.email ?? "", name: next?.name });
    },

    load: async (): Promise<void> => {
      emit({ ...snapshot, loading: true, error: null });
      try {
        const { settings } = await deps.getSettings();
        emit({
          ...snapshot,
          start: settings.availableHoursStart,
          end: settings.availableHoursEnd,
          loading: false,
          error: null,
        });
      } catch (error) {
        // Identity stays — a settings failure never blanks the profile.
        emit({ ...snapshot, loading: false, error: errorText(error) });
      }
    },

    setHours: (start: string, end: string): void => {
      emit({ ...snapshot, start, end, saved: false });
    },

    save: async (): Promise<void> => {
      if (snapshot.saving) return;
      if (!isValidHoursEdge(snapshot.start) || !isValidHoursEdge(snapshot.end)) {
        const message =
          'Hours must be "HH:MM" (00:00–23:59) — e.g. 07:00 and 23:00.';
        emit({ ...snapshot, error: message, saved: false });
        throw new Error(message);
      }
      emit({ ...snapshot, saving: true, error: null, saved: false });
      try {
        // Both edges travel together; `putSettings` merges the stored model
        // back in (PUT 422s without hours — Global Constraints).
        await deps.putSettings({
          availableHoursStart: snapshot.start,
          availableHoursEnd: snapshot.end,
        });
        emit({ ...snapshot, saving: false, saved: true, error: null });
      } catch (error) {
        const message = errorText(error);
        emit({ ...snapshot, saving: false, saved: false, error: message });
        throw new Error(message);
      }
    },

    logout: (): void => {
      deps.signOut();
      emit({ ...snapshot, loggedOut: true });
      deps.push("/login");
    },

    dismissNotices: (): void => {
      emit({ ...snapshot, error: null, saved: false });
    },
  };
}

function initialsFor(email: string, name?: string): string {
  const display = (name ?? email).trim();
  const letters = display.replace(/[^A-Za-z]/g, "");
  return letters.slice(0, 2).toUpperCase() || "?";
}

const INITIAL: AccountSnapshot = {
  email: "",
  name: undefined,
  start: "",
  end: "",
  loading: true,
  saving: false,
  error: null,
  saved: false,
  loggedOut: false,
};

export default function AccountPage(): React.ReactElement {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<AccountSnapshot>(INITIAL);
  const [controller] = useState<AccountController>(() =>
    createAccountController(profile, {
      getSettings: defaultGetSettings,
      putSettings: (patch) => defaultPutSettings(patch),
      signOut,
      push: (url) => router.push(url),
      notify: (next) => setSnapshot(next),
    }),
  );

  // Identity can resolve after mount; settings load once per account.
  useEffect(() => {
    controller.setProfile(profile);
    void controller.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, profile?.email, profile?.name]);

  return (
    <div
      className="view"
      id="view-settings"
      style={{ display: "flex", flexDirection: "column", gap: "12px" }}
    >
      <div className="panel" style={{ maxWidth: "min(480px,100%)", marginTop: "4px" }}>
        <div className="sub" style={{ paddingTop: "12px" }}>Signed in.</div>
        <div className="identity" style={{ padding: "0 12px 12px" }}>
          <div
            className="avatar"
            style={{ width: "40px", height: "40px", fontSize: "14px" }}
          >
            {initialsFor(snapshot.email, snapshot.name)}
          </div>
          <div className="meta">
            <b>{snapshot.name ?? snapshot.email}</b>
            <span>{snapshot.email}</span>
          </div>
        </div>
        <div style={{ marginTop: "14px" }}>
          <button
            className="btn ghost"
            type="button"
            onClick={() => controller.logout()}
          >
            Sign out
          </button>
        </div>
      </div>
      <ProfileSetup title="Rhythm" compact />
      <div className="panel" style={{ maxWidth: "min(480px,100%)" }}>
        <h3>Available hours</h3>
        <div className="sub">
          The routine only schedules inside this window (07:00–23:00 grid,
          15-minute snap).
        </div>
        {snapshot.loading ? <p className="note">Loading settings…</p> : null}
        {!snapshot.loading ? (
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <div className="field">
              <label htmlFor="account-start">Day starts</label>
              <input
                id="account-start"
                type="text"
                inputMode="numeric"
                placeholder="07:00"
                value={snapshot.start}
                disabled={snapshot.saving}
                onChange={(event) =>
                  controller.setHours(event.target.value, snapshot.end)
                }
              />
            </div>
            <div className="field">
              <label htmlFor="account-end">Day ends</label>
              <input
                id="account-end"
                type="text"
                inputMode="numeric"
                placeholder="23:00"
                value={snapshot.end}
                disabled={snapshot.saving}
                onChange={(event) =>
                  controller.setHours(snapshot.start, event.target.value)
                }
              />
            </div>
          </div>
        ) : null}
        {!snapshot.loading ? (
          <div style={{ marginTop: "14px" }}>
            <button
              className="btn primary"
              type="button"
              disabled={snapshot.saving}
              onClick={() => void controller.save().catch(() => {})}
            >
              {snapshot.saving ? "Saving…" : "Save hours"}
            </button>
          </div>
        ) : null}
        {snapshot.saved ? (
          <p className="note" role="status">
            Hours saved.
          </p>
        ) : null}
        {snapshot.error !== null ? (
          <div className="add-err" role="alert">
            {snapshot.error}{" "}
            <button type="button" onClick={() => controller.dismissNotices()}>
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
