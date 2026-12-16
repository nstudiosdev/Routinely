"use client";

import { useCallback, useRef, useState } from "react";

// Theme toggle: paper (default, daylight) ⇄ ink (after sunset) with a
// circular View Transition from the toggle. Stored preference wins
// (localStorage `rc-theme`); no stored preference = the paper theme.

const KEY = "rc-theme";

/**
 * Chromium keeps a stale snapshot of `backdrop-filter` layers across a View
 * Transition, which leaves the sticky topbar (and drawer surfaces) painted in
 * the previous theme after the wipe. Dropping the filter for two frames makes
 * the compositor re-sample the new theme.
 */
function repaintBackdropLayers(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.add("theme-repaint");
  const clear = () => root.classList.remove("theme-repaint");
  requestAnimationFrame(() => requestAnimationFrame(clear));
  // Background tabs throttle rAF: always release the filter reset.
  window.setTimeout(clear, 120);
}

type TransitionCapableDocument = {
  startViewTransition?: (update: () => void) => {
    ready: Promise<void>;
    finished?: Promise<void>;
  };
};

export default function ThemeToggle() {
  // Lazy init (not an effect): reads the stored preference once per mount
  // and syncs the DOM class before paint. SSR renders paper; the button
  // carries suppressHydrationWarning for the stored-ink case.
  const [dark, setDark] = useState(() => {
    if (typeof document === "undefined") return false;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(KEY);
    } catch {
      stored = null; // Storage unavailable — stay on the paper default.
    }
    const isDark = stored === "dark";
    if (isDark) document.documentElement.classList.add("dark");
    return isDark;
  });
  const busy = useRef(false);

  const applyTheme = useCallback(() => {
    const next = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", next);
    setDark(next);
    try {
      localStorage.setItem(KEY, next ? "dark" : "light");
    } catch {
      // Quota or access errors keep the DOM state only.
    }
  }, []);

  const onClick = useCallback(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const visible = document.visibilityState === "visible";
    const doc = document as unknown as TransitionCapableDocument;
    // Direction is decided before the class flips: light → dark wipes down,
    // dark → light wipes up (skiper-style rectangle reveal).
    const goingDark = !document.documentElement.classList.contains("dark");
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
          const wipe = document.documentElement.animate(
            {
              clipPath: goingDark
                ? ["inset(0% 0% 100% 0%)", "inset(0% 0% 0% 0%)"]
                : ["inset(100% 0% 0% 0%)", "inset(0% 0% 0% 0%)"],
            },
            {
              duration: 620,
              easing: "cubic-bezier(.76, 0, .24, 1)",
              pseudoElement: "::view-transition-new(root)",
            },
          );
          // The wipe's own finish is the reliable end signal; a canceled
          // animation (interrupted transition) settles immediately too.
          wipe.finished.then(done, done);
        })
        .catch(() => {
          applyTheme();
        });
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        busy.current = false;
        repaintBackdropLayers();
      };
      if (transition.finished && transition.finished.then) transition.finished.then(done, done);
      setTimeout(done, 900); // safety: a stalled transition must never deadlock the toggle
    } else if (!reduced && visible) {
      // Fallback: quick global cross-fade.
      document.documentElement.classList.add("theme-anim");
      applyTheme();
      repaintBackdropLayers();
      setTimeout(() => document.documentElement.classList.remove("theme-anim"), 360);
    } else {
      applyTheme(); // hidden tab or reduced motion: instant swap
      repaintBackdropLayers();
    }
  }, [applyTheme]);

  return (
    <button
      className="theme-btn"
      id="themeBtn"
      type="button"
      suppressHydrationWarning
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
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
