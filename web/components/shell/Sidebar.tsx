"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth, type AuthProfile } from "../../lib/auth-provider";

function initialsFor(profile: AuthProfile | null): string {
  const display = (profile?.name ?? profile?.email ?? "").trim();
  const letters = display.replace(/[^A-Za-z]/g, "");
  return letters.slice(0, 2).toUpperCase() || "?";
}

const ITEMS = [
  {
    href: "/routine",
    label: "Board",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
      </svg>
    ),
  },
  {
    href: "/daily",
    label: "Daily",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <path d="M8 2v4M16 2v4M3 10h18" />
        <path d="M9 15.5l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: "/offtimes",
    label: "Commitments",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
];

export default function Sidebar({
  onRetract,
  onExpand,
}: {
  onRetract: () => void;
  onExpand: () => void;
}) {
  const pathname = usePathname();
  const { status, profile } = useAuth();
  const signedIn = status === "authenticated";
  return (
    <aside className="sidebar">
      <button className="side-reopen" aria-label="Open the menu" title="Open the menu" onClick={onExpand}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      <div className="side-inner">
        <div className="brand">
          <Link href="/routine" className="brand-name" aria-label="Routinely — Board">
            <b>Routine</b>
            <em>ly</em>
          </Link>
          <button className="side-close" aria-label="Retract the menu" title="Retract the menu" onClick={onRetract}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </div>
        <nav className="nav" aria-label="Workspace">
          {ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                title={item.label}
              >
                <span className="nav-icon">{item.icon}</span>
                <span className="nav-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="spacer"></div>
        {/* Identity slot: neutral placeholder when signed out, live profile when signed in. */}
        <div className="side-foot">
          <Link
            href={signedIn ? "/account" : "/login"}
            className={pathname.startsWith("/account") && signedIn ? "user active" : "user"}
            aria-label={signedIn ? "Account" : "Sign in"}
            title={signedIn ? "Account" : "Sign in"}
          >
            <div className="avatar" aria-hidden="true">
              {signedIn ? initialsFor(profile) : "?"}
            </div>
            <div className="who">
              <b>{signedIn ? (profile?.name ?? profile?.email ?? "Account") : "Sign in"}</b>
              <span>{signedIn ? (profile?.email ?? "") : "Google sign-in"}</span>
            </div>
            <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m9 6 6 6-6 6" />
            </svg>
          </Link>
        </div>
      </div>
    </aside>
  );
}
