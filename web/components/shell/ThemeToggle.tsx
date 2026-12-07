"use client";

import { useCallback, useRef, useState } from "react";

// Theme toggle: dark ⇄ light with a circular View Transition from the toggle.
// Stored preference wins (localStorage `rc-theme`); default = dark console.

const KEY = "rc-theme";

type TransitionCapableDocument = {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>;
    finished?: Promise<void>;
  };
};

export default function ThemeToggle() {
  // Lazy init (not an effect): reads the stored preference once per mount
  // and syncs the DOM class before paint. SSR renders dark; the button
  // carries suppressHydrationWarning for the stored-light case.
  const [light, setLight] = useState(() => {
    if (typeof document === "undefined") return false;
    let stored = false;
    try {
      stored = localStorage.getItem(KEY) === "light";
    } catch {
      stored = false; // Storage unavailable — stay on the default dark console.
    }
    if (stored) document.documentElement.classList.add("light");
    return stored;
  });
  const busy = useRef(false);

  const applyTheme = useCallback(() => {
    const next = !document.documentElement.classList.contains("light");
    document.documentElement.classList.toggle("light", next);
    setLight(next);
    try {
      localStorage.setItem(KEY, next ? "light" : "dark");
    } catch {
      // Quota or access errors keep the DOM state only.
    }
  }, []);

  const onClick = useCallback(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const visible = document.visibilityState === "visible";
    const doc = document as unknown as TransitionCapableDocument;
    if (doc.startViewTransition && !reduced && visible && !busy.current) {
      busy.current = true;
      let transition: { ready: Promise<void>; finished?: Promise<void> } | null = null;
      try {
        transition = doc.startViewTransition(applyTheme);
      } catch {
        applyTheme();
        busy.current = false;
        return;
      }
      transition.ready
        .then(() => {
          const btn = document.getElementById("themeBtn");
          if (!btn) return;
          const r = btn.getBoundingClientRect();
          const x = r.left + r.width / 2;
          const y = r.top + r.height / 2;
          const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
          document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            {
              duration: 550,
              easing: "cubic-bezier(.22,.61,.36,1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
        })
        .catch(() => {
          applyTheme();
        });
      const done = () => {
        busy.current = false;
      };
      if (transition.finished && transition.finished.then) transition.finished.then(done, done);
      setTimeout(done, 900); // safety: a stalled transition must never deadlock the toggle
    } else if (!reduced && visible) {
      // Fallback: quick global cross-fade.
      document.documentElement.classList.add("theme-anim");
      applyTheme();
      setTimeout(() => document.documentElement.classList.remove("theme-anim"), 360);
    } else {
      applyTheme(); // hidden tab or reduced motion: instant swap
    }
  }, [applyTheme]);

  return (
    <button
      className="theme-btn"
      id="themeBtn"
      type="button"
      suppressHydrationWarning
      aria-label={light ? "Switch to dark mode" : "Switch to light mode"}
      onClick={onClick}
    >
      <svg className="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
      <svg className="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    </button>
  );
}
