"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";

const TITLES: Record<string, string> = {
  "/routine": "Board",
  "/daily": "Daily Task",
  "/tasks": "Tasks",
  "/offtimes": "Commitments",
  "/account": "Account",
  "/login": "Welcome",
};

const MOBILE_ITEMS = [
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
        <path d="M8 2v4M16 2v4M3 10h18M9 15.5l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: "/offtimes",
    label: "Commitments",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    href: "/account",
    label: "Account",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    ),
  },
];

// Panel controller: owns the `.app` retract classes for both drawers.
// Below 1024 both drawers start collapsed; crossing the breakpoint collapses
// them; opening one closes the other when space is tight (<900px) — mockup §responsive.
export default function PanelController({ children, chat }: { children: React.ReactNode; chat?: React.ReactNode }) {
  const pathname = usePathname();
  // Lazy init (not an effect): below 1024 both drawers start collapsed.
  // SSR renders expanded; the `.app` div carries suppressHydrationWarning
  // because the initial panel state is client-viewport-only.
  const [panels, setPanels] = useState(() => {
    const collapsed = typeof window !== "undefined" && window.innerWidth < 1024;
    return { left: collapsed, right: collapsed };
  });
  const { left: leftRetracted, right: retracted } = panels;
  const wasDesktop = useRef(
    typeof window === "undefined" || window.innerWidth >= 1024,
  );

  useEffect(() => {
    const onResize = () => {
      const isDesktop = window.innerWidth >= 1024;
      if (wasDesktop.current && !isDesktop) {
        setPanels({ left: true, right: true });
      }
      wasDesktop.current = isDesktop;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Popups freeze the dashboard behind them, but the popup itself should
  // still scroll when the pointer is over the backdrop. Wheel events that
  // land outside the topmost dialog are forwarded to that dialog's scroller.
  useEffect(() => {
    function onWheel(event: WheelEvent): void {
      if (event.defaultPrevented) return;
      const modals = document.querySelectorAll<HTMLElement>(".modal");
      if (modals.length === 0) return;
      const modal = modals[modals.length - 1];
      const dialog = modal.querySelector<HTMLElement>(".dialog");
      if (dialog === null) return;
      const target = event.target;
      if (target instanceof Node && dialog.contains(target)) return;
      const max = dialog.scrollHeight - dialog.clientHeight;
      if (max <= 0) return;
      const next = Math.min(Math.max(dialog.scrollTop + event.deltaY, 0), max);
      if (next === dialog.scrollTop) return;
      dialog.scrollTop = next;
      event.preventDefault();
    }
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);

  const retractMenu = useCallback(() => setPanels((p) => ({ ...p, left: true })), []);
  const expandMenu = useCallback(() => {
    const closeOther = window.innerWidth < 900;
    setPanels((p) => ({ ...p, left: false, right: closeOther ? true : p.right }));
  }, []);
  const retractChat = useCallback(() => setPanels((p) => ({ ...p, right: true })), []);
  const expandChat = useCallback(() => {
    const closeOther = window.innerWidth < 900;
    setPanels((p) => ({ ...p, right: false, left: closeOther ? true : p.left }));
  }, []);

  const isAccount = pathname === "/account";
  const appClass = `app${leftRetracted ? " left-retracted" : ""}${retracted ? " retracted" : ""}${
    isAccount ? " account" : ""
  }`;
  const title = TITLES[pathname] ?? "Board";

  return (
    <>
      <div className={appClass} suppressHydrationWarning>
        <Sidebar onRetract={retractMenu} onExpand={expandMenu} />
        <main className="main">
          <div className="topbar">
            <h1>{title}</h1>
            <ThemeToggle />
          </div>
          {children}
        </main>
        {/* Chat pane placeholder — the real ChatPane mounts here in Task 6. */}
        <aside className="chat">
          <button className="chat-reopen" aria-label="Open the assistant" onClick={expandChat}>
            <span className="chat-reopen-mark" aria-hidden="true" />
          </button>
          <div className="chat-inner">
            <header className="chat-head">
              <span className="chat-mark" aria-hidden="true" />
              <div className="chat-head-text">
                <b>Assistant</b>
                <span>Edits your week on request</span>
              </div>
              <button className="chat-close" aria-label="Retract the assistant" onClick={retractChat}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
            </header>
            {chat ?? (
              <>
                <div className="log"></div>
                <div className="composer">
                  <div className="composer-box">
                    <textarea
                      rows={1}
                      placeholder="Ask for a change…"
                      aria-label="Message the assistant"
                      disabled
                    />
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
      <nav className="mobile-nav" aria-label="Primary">
        {MOBILE_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={active ? "active" : ""}
              aria-current={active ? "page" : undefined}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
