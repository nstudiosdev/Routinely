// Focus + keyboard contract for modal dialogs: focus moves inside on open,
// Tab cycles within the dialog, Escape asks the owner to close it, and focus
// returns to the trigger on unmount. Nested modals only let the topmost one
// handle Escape.

"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function useDialog(
  dialogRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  active = true,
): void {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!active) return;
    const node = dialogRef.current;
    if (node === null) return;
    const root: HTMLElement = node;
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusables = (): HTMLElement[] =>
      [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => element.getClientRects().length > 0,
      );

    // Move focus inside without hijacking fields that already auto-focus.
    const initial = focusables()[0];
    if (initial) initial.focus();
    else {
      node.tabIndex = -1;
      node.focus();
    }

    function onKey(event: KeyboardEvent): void {
      const modals = document.querySelectorAll<HTMLElement>(".modal");
      if (modals.length > 0 && root.closest(".modal") !== modals[modals.length - 1]) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [dialogRef, active]);
}
