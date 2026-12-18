// Account screen: identity from `useAuth`, the profile/rhythm panel and
// sign-out. The manual available-hours editor was removed — the schedulable
// window comes from the profile preset, which `ProfileSetup` writes itself.

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type AuthProfile } from "../../lib/auth-provider.tsx";
import ProfileSetup from "../../components/routine/ProfileSetup.tsx";

export interface AccountSnapshot {
  email: string;
  name?: string;
  loggedOut: boolean;
}

export interface AccountDeps {
  signOut: () => void;
  push: (url: string) => void;
  notify?: (snapshot: AccountSnapshot) => void;
}

export interface AccountController {
  getSnapshot: () => AccountSnapshot;
  setProfile: (profile: AuthProfile | null) => void;
  logout: () => void;
}

export function createAccountController(
  profile: AuthProfile | null,
  deps: AccountDeps,
): AccountController {
  let snapshot: AccountSnapshot = {
    email: profile?.email ?? "",
    name: profile?.name,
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

    logout: (): void => {
      deps.signOut();
      emit({ ...snapshot, loggedOut: true });
      deps.push("/login");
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
  loggedOut: false,
};

export default function AccountPage(): React.ReactElement {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<AccountSnapshot>(INITIAL);
  const [controller] = useState<AccountController>(() =>
    createAccountController(profile, {
      signOut,
      push: (url) => router.push(url),
      notify: (next) => setSnapshot(next),
    }),
  );

  // Identity can resolve after mount; keep the card in sync.
  useEffect(() => {
    controller.setProfile(profile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, profile?.email, profile?.name]);

  const displayName =
    (snapshot.name ?? "").trim() || snapshot.email || "Your account";
  const showEmail =
    snapshot.email.length > 0 && snapshot.email !== displayName;

  return (
    <div className="view account-view" id="view-settings">
      <ProfileSetup title="Profile" compact />
      <header className="account-id">
        <div className="account-avatar" aria-hidden="true">
          {initialsFor(snapshot.email, snapshot.name)}
        </div>
        <div className="account-who">
          <h2>{displayName}</h2>
          {showEmail ? <p>{snapshot.email}</p> : null}
        </div>
        <button
          className="btn account-signout"
          type="button"
          onClick={() => controller.logout()}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
          Sign out
        </button>
      </header>
    </div>
  );
}
