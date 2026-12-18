"use client";

import Link from "next/link";

export default function ErrorScreen({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.ReactElement {
  return (
    <div className="view fallback-view">
      <div className="fallback-card">
        <span className="fallback-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5v5.5M12 16.5h.01" />
          </svg>
        </span>
        <h2>Something broke on this screen.</h2>
        <p>
          An unexpected error stopped this view. Your saved tasks and routine
          are untouched.
        </p>
        <div className="fallback-actions">
          <button className="btn primary" type="button" onClick={reset}>
            Try again
          </button>
          <Link className="btn" href="/routine">
            Back to the board
          </Link>
        </div>
      </div>
    </div>
  );
}
