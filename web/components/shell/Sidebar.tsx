"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  {
    href: "/routine",
    label: "Routine",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <path d="M8 2v4M16 2v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" />
      </svg>
    ),
  },
  {
    href: "/daily",
    label: "Daily",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <path d="M8 2v4M16 2v4M3 10h18" />
        <path d="M9 15.5l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: "/tasks",
    label: "Tasks",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
      </svg>
    ),
  },
  {
    href: "/offtimes",
    label: "Off-timings",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
  return (
    <aside className="sidebar">
      <button className="side-reopen" aria-label="Open the menu" onClick={onExpand}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      <div className="side-inner">
        <div className="brand">
          <div className="brand-top">
            <span className="logo">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <rect x="3" y="4" width="18" height="18" rx="3" />
                <path d="M8 2v4M16 2v4M3 10h18" />
              </svg>
            </span>
            <button className="side-close" aria-label="Retract the menu" onClick={onRetract}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          </div>
          <span className="brand-name">Routine Creator</span>
        </div>
        <nav className="nav">
          {ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={pathname.startsWith(item.href) ? "active" : ""}
            >
              {item.icon}
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="spacer"></div>
        {/* Identity slot — Task 3 wires the real profile + sign-out here. */}
        <Link
          href="/account"
          className={pathname.startsWith("/account") ? "user active" : "user"}
          aria-label="Account"
          title="Account"
        >
          <div className="avatar">NK</div>
          <div className="who">
            Nafiz K.<span>pnasim999@gmail.com</span>
          </div>
          <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </Link>
      </div>
    </aside>
  );
}
