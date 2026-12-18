"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import ThemeToggle from "./ThemeToggle";

const TITLES: Record<string, string> = {
  "/routine": "Board",
  "/daily": "Daily Task",
  "/offtimes": "Commitments",
  "/account": "Account",
};

const MOBILE_ITEMS = [
  {
    href: "/routine",
    label: "Board",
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

// Panel controller: owns the sidebar retract state and the assistant's
// placement. Wide desktops (≥1440px) dock the assistant as a third column by
// default and remember whether it was left open; narrower viewports keep the
// board full-width and open the assistant as an overlay sheet from the
// floating launcher.
const WIDE_ASSISTANT = 1440;
const ASSISTANT_PREF = "rc-assistant-docked";

function readAssistantPref(): boolean {
  try {
    return localStorage.getItem(ASSISTANT_PREF) !== "closed";
  } catch {
    return true;
  }
}

export default function PanelController({ children, chat }: { children: React.ReactNode; chat?: React.ReactNode }) {
  const pathname = usePathname();
  // Lazy init (not an effect): below 1024 the sidebar starts collapsed.
  // SSR renders expanded; the `.app` div carries suppressHydrationWarning
  // because the initial panel state is client-viewport-only.
  const [leftRetracted, setLeftRetracted] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 1024,
  );
  const [isWide, setIsWide] = useState(
    () => typeof window === "undefined" || window.innerWidth >= WIDE_ASSISTANT,
  );
  const [assistantOpen, setAssistantOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.innerWidth >= WIDE_ASSISTANT && readAssistantPref();
  });
  const wasDesktop = useRef(
    typeof window === "undefined" || window.innerWidth >= 1024,
  );
  const wasWide = useRef(
    typeof window === "undefined" || window.innerWidth >= WIDE_ASSISTANT,
  );
  const chatCloseRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onResize = () => {
      const isDesktop = window.innerWidth >= 1024;
      if (wasDesktop.current && !isDesktop) setLeftRetracted(true);
      wasDesktop.current = isDesktop;

      const wide = window.innerWidth >= WIDE_ASSISTANT;
      if (wide !== wasWide.current) {
        wasWide.current = wide;
        setIsWide(wide);
        setAssistantOpen(wide ? readAssistantPref() : false);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Overlay sheet: Escape closes it and focus lands on its close control.
  useEffect(() => {
    if (!assistantOpen || isWide) return;
    const frame = requestAnimationFrame(() => chatCloseRef.current?.focus());
    function onKey(event: KeyboardEvent): void {
      if (event.key === "Escape") setAssistantOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [assistantOpen, isWide]);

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

  const retractMenu = useCallback(() => setLeftRetracted(true), []);
  const expandMenu = useCallback(() => setLeftRetracted(false), []);

  const openAssistant = useCallback(() => {
    setAssistantOpen(true);
    if (window.innerWidth >= WIDE_ASSISTANT) {
      try {
        localStorage.setItem(ASSISTANT_PREF, "open");
      } catch {
        // Preference persistence is best-effort.
      }
    }
  }, []);
  const closeAssistant = useCallback(() => {
    setAssistantOpen(false);
    if (window.innerWidth >= WIDE_ASSISTANT) {
      try {
        localStorage.setItem(ASSISTANT_PREF, "closed");
      } catch {
        // Preference persistence is best-effort.
      }
    }
  }, []);

  // Sign-in is a standalone card: no shell, no assistant, no launcher.
  if (pathname === "/login") return <>{children}</>;

  const isAccount = pathname === "/account";
  const assistantMode = assistantOpen
    ? isWide
      ? "assistant-docked"
      : "assistant-sheet"
    : isWide
      ? "assistant-rail"
      : "assistant-closed";
  const appClass = `app${leftRetracted ? " left-retracted" : ""} ${assistantMode}${
    isAccount ? " account" : ""
  }`;
  const title = TITLES[pathname] ?? "Not found";

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <div className={appClass} suppressHydrationWarning>
        <Sidebar onRetract={retractMenu} onExpand={expandMenu} />
        <main className="main" id="main-content" tabIndex={-1}>
          <div className="topbar">
            <h1>{title}</h1>
            <ThemeToggle />
          </div>
          {children}
        </main>
        {/* Assistant: docked column on wide desktops, rail when collapsed
            there, and an overlay sheet below the dock breakpoint. */}
        <aside className="chat" id="assistant-panel" aria-label="Assistant">
          <button className="chat-reopen" aria-label="Open the assistant" onClick={openAssistant}>
            <span className="chat-reopen-mark" aria-hidden="true" />
          </button>
          <div className="chat-inner">
            <header className="chat-head">
              <span className="chat-mark" aria-hidden="true" />
              <div className="chat-head-text">
                <b>Assistant</b>
                <span>Edits your week on request</span>
              </div>
              <button
                ref={chatCloseRef}
                className="chat-close"
                aria-label="Retract the assistant"
                onClick={closeAssistant}
              >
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
      {!isWide && assistantOpen ? (
        <div
          className="assistant-scrim"
          aria-hidden="true"
          onClick={closeAssistant}
        />
      ) : null}
      {!isWide && !assistantOpen ? (
        <button
          type="button"
          className="assistant-launcher"
          aria-label="Open the assistant"
          aria-controls="assistant-panel"
          onClick={openAssistant}
        >
          <span className="assistant-launcher-mark" aria-hidden="true" />
          <span className="assistant-launcher-label">Assistant</span>
        </button>
      ) : null}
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
