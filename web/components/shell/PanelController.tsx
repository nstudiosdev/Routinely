"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";

const TITLES: Record<string, string> = {
  "/routine": "Routine review",
  "/daily": "Daily",
  "/tasks": "Tasks",
  "/offtimes": "Off-timings",
  "/account": "Account",
};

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
  const title = TITLES[pathname] ?? "Routine review";

  return (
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </button>
        <div className="chat-inner">
          <header>
            <span className="dot"></span>
            <div>
              <b>Routine assistant</b>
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
                <input placeholder="Send a command or ask…" aria-label="Message the assistant" disabled />
                <button className="send" aria-label="Send" disabled>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
                  </svg>
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
