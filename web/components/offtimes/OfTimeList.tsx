// Commitment rows: a clock column, the label with the days it repeats on,
// any buffers, and quiet row actions. Removal keeps the mockup's fade + FLIP
// treatment (`prefers-reduced-motion` bypass) — the same one `TaskList` uses.

"use client";

import { daysFromRecurRule } from "../../lib/rrule.ts";
import type { Offtime } from "../../lib/api-offtimes.ts";

export interface OfTimeListProps {
  offtimes: Offtime[];
  onAdd: () => void;
  onEdit: (offtime: Offtime) => void;
  onRemove: (offtime: Offtime) => void;
}

const SHORT_DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Mon · Wed · Fri" from a stored weekly rule (day order, 0 = Sunday). */
export function daySummary(recurRule: string): string {
  const days = daysFromRecurRule(recurRule);
  if (days.length === 0) return "No days";
  if (days.length === 7) return "Every day";
  return days.map((day) => SHORT_DAY_LABELS[day]).join(" · ");
}

/** "08:00" + 90 → "09:30" (24-hour clock, wraps past midnight). */
export function endTime(startTime: string, durationMinutes: number): string {
  const match = /^(\d{2}):(\d{2})$/.exec(startTime);
  if (match === null) return startTime;
  const total =
    Number(match[1]) * 60 + Number(match[2]) + durationMinutes;
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(
    wrapped % 60,
  ).padStart(2, "0")}`;
}

export function animateRemoveFrame(offtimeId: string, done: () => void): void {
  if (typeof document === "undefined" || typeof window === "undefined") {
    done();
    return;
  }
  const frame = document.querySelector(`[data-offtime-id="${CSS.escape(offtimeId)}"]`);
  const reduceMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!frame || !(frame instanceof HTMLElement) || reduceMotion) {
    done();
    return;
  }
  const siblings = frame.parentElement ? [...frame.parentElement.children] : [];
  const followers = siblings
    .slice(siblings.indexOf(frame) + 1)
    .map((element) => ({
      element: element as HTMLElement,
      top: (element as HTMLElement).getBoundingClientRect().top,
    }));
  frame.style.transition =
    "opacity .25s ease, transform .25s cubic-bezier(.22,.61,.36,1)";
  frame.style.opacity = "0";
  frame.style.transform = "translateX(-16px)";
  window.setTimeout(() => {
    done();
    // FLIP: surviving siblings glide up (transform-only) after the re-render.
    window.requestAnimationFrame(() => {
      for (const { element, top } of followers) {
        if (!element.isConnected) continue;
        const dy = top - element.getBoundingClientRect().top;
        if (!dy) continue;
        element.style.transition = "none";
        element.style.transform = `translateY(${dy}px)`;
        void element.offsetWidth;
        element.style.transition = "transform .3s cubic-bezier(.22,.61,.36,1)";
        element.style.transform = "";
      }
    });
  }, 250);
}

export default function OfTimeList({
  offtimes,
  onAdd,
  onEdit,
  onRemove,
}: OfTimeListProps): React.ReactElement {
  if (offtimes.length === 0) {
    return (
      <div className="commit-empty">
        <span className="commit-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3.5 2.5M9 2.5h6" />
          </svg>
        </span>
        <h3>Nothing fixed yet</h3>
        <p>
          Add the times that repeat every week — a class, a shift, dinner — and
          the routine will keep them clear.
        </p>
        <button className="btn" type="button" onClick={onAdd}>
          Add the first commitment
        </button>
      </div>
    );
  }

  return (
    <div className="commit-list">
      {offtimes.map((offtime) => {
        const days = daysFromRecurRule(offtime.recurRule);
        const summary = daySummary(offtime.recurRule);
        const buffers: string[] = [];
        if (offtime.bufferBeforeMinutes > 0) {
          buffers.push(`+${offtime.bufferBeforeMinutes} before`);
        }
        if (offtime.bufferAfterMinutes > 0) {
          buffers.push(`+${offtime.bufferAfterMinutes} after`);
        }
        return (
          <article
            className="commit-row"
            key={offtime.id}
            data-offtime-id={offtime.id}
          >
            <div className="commit-clock">
              <b>{offtime.startTime}</b>
              <span>{endTime(offtime.startTime, offtime.durationMinutes)}</span>
            </div>
            <div className="commit-info">
              <b title={offtime.title}>{offtime.title}</b>
              <div className="commit-days" title={summary}>
                {days.length === 7 ? (
                  <span className="commit-day all">Every day</span>
                ) : (
                  days.map((day) => (
                    <span className="commit-day" key={day}>
                      {SHORT_DAY_LABELS[day]}
                    </span>
                  ))
                )}
              </div>
              {buffers.length > 0 ? (
                <span className="commit-buffers">
                  Buffer {buffers.join(" · ")}
                </span>
              ) : null}
            </div>
            <div className="commit-acts">
              <button
                className="btn"
                type="button"
                aria-label={`Edit ${offtime.title}`}
                onClick={() => onEdit(offtime)}
              >
                Edit
              </button>
              <button
                className="btn remove"
                type="button"
                aria-label={`Remove ${offtime.title}`}
                onClick={() => onRemove(offtime)}
              >
                Remove
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
