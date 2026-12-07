// Off-timing frames with the mockup's animated removal: the frame
// fades/slides out while surviving siblings FLIP-glide into place
// (transform-only), mirroring the mockup's `removeTask` (fade + FLIP,
// `prefers-reduced-motion` bypass) — the same treatment `TaskList` gives
// task cards.
"use client";

import { daysFromRecurRule } from "../../lib/rrule.ts";
import type { Offtime } from "../../lib/api-offtimes.ts";

export interface OfTimeListProps {
  offtimes: Offtime[];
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
  onEdit,
  onRemove,
}: OfTimeListProps): React.ReactElement {
  if (offtimes.length === 0) {
    return <p className="note">No time frames yet — add the first one below.</p>;
  }
  return (
    <>
      {offtimes.map((offtime) => (
        <div className="frame" key={offtime.id} data-offtime-id={offtime.id}>
          <div className="swatch"></div>
          <div className="meta">
            <b>{offtime.title}</b>
            <span>
              {offtime.startTime} – {endTime(offtime.startTime, offtime.durationMinutes)}{" "}
              · every week
            </span>
          </div>
          <div className="acts">
            <span className="days">{daySummary(offtime.recurRule)}</span>
            <button
              className="btn ghost small"
              type="button"
              onClick={() => onEdit(offtime)}
            >
              Edit
            </button>
            <button
              className="btn ghost small"
              type="button"
              style={{ color: "var(--destructive)" }}
              onClick={() => onRemove(offtime)}
            >
              Remove
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
