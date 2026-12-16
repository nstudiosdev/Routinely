// Model selector: a pill trigger plus a themed listbox of registry models.
// Selection persists via settings PUT — `putSettings` GETs the current hours
// first and PUTs hours + model together (PUT 422s without hours). The chosen
// id is used as `model` on each chat request.
//
// A custom listbox (not a native <select>) because model labels are long: the
// pill ellipsises at rest, the menu shows every label in full, and the whole
// pill — label, value and chevron — opens the menu. Focus stays on the
// trigger; Arrow keys move the active option (`aria-activedescendant`).

"use client";

import { useEffect, useRef, useState } from "react";
import { listModels, type ModelInfo } from "../../lib/api-chat.ts";
import { putSettings } from "../../lib/api-settings.ts";
import { useAuth, type AuthStatus } from "../../lib/auth-provider.tsx";

/**
 * Prefetch gate: the model registry is fetched only when signed in.
 * Anonymous mounts must make ZERO `getModels` calls (no 401 console noise).
 */
export function shouldLoadModels(status: AuthStatus): boolean {
  return status === "authenticated";
}

const OPTION_ID = (id: string): string => `chat-model-option-${id.replace(/[^a-z0-9-]/gi, "-")}`;

export default function ModelSelector({
  value,
  onSelect,
}: {
  value: string | null;
  onSelect: (model: string) => void;
}): React.ReactElement | null {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [registryDefault, setRegistryDefault] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const { status } = useAuth();

  useEffect(() => {
    if (!shouldLoadModels(status)) return;
    let cancelled = false;
    void listModels().then(
      ({ models: listed, default: fallback }) => {
        if (cancelled) return;
        setModels(listed);
        setRegistryDefault(fallback);
      },
      (loadError: unknown) => {
        if (cancelled) return;
        setError(
          loadError instanceof Error && loadError.message.length > 0
            ? loadError.message
            : "Could not load models.",
        );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [status]);

  // A click anywhere outside the pill/menu closes the list.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent): void {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const selectedId = value ?? registryDefault;
  const selectedIndex = models.findIndex((model) => model.id === selectedId);
  const selected = selectedIndex >= 0 ? models[selectedIndex] : undefined;

  function openMenu(): void {
    if (saving || models.length === 0) return;
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  async function handleChange(id: string): Promise<void> {
    if (id === selectedId || saving) return;
    setSaving(true);
    setError(null);
    try {
      await putSettings({ model: id });
      onSelect(id);
    } catch (saveError) {
      setError(
        saveError instanceof Error && saveError.message.length > 0
          ? saveError.message
          : "Could not save the model.",
      );
    } finally {
      setSaving(false);
    }
  }

  function choose(id: string): void {
    setOpen(false);
    triggerRef.current?.focus();
    void handleChange(id);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>): void {
    if (!open) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openMenu();
      }
      return;
    }
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActive((index) => Math.min(index + 1, models.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActive((index) => Math.max(index - 1, 0));
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(models.length - 1);
        break;
      case "Enter":
      case " ": {
        event.preventDefault();
        const model = models[active];
        if (model) choose(model.id);
        break;
      }
      case "Escape":
        event.preventDefault();
        setOpen(false);
        break;
      case "Tab":
        setOpen(false);
        break;
      default:
        break;
    }
  }

  // Nothing to choose yet (anonymous mount or registry still loading): render
  // no empty pill. A load error still surfaces below.
  if (models.length === 0 && error === null) return null;

  return (
    <div
      className="chat-model"
      ref={wrapRef}
      onClick={(event) => {
        // The whole pill is the affordance: clicks on the label or padding
        // open the menu too. Trigger and menu clicks handle themselves.
        if (
          event.target instanceof Element &&
          event.target.closest(".chat-model-trigger, .chat-model-menu, .chat-model-err")
        ) {
          return;
        }
        if (open) setOpen(false);
        else openMenu();
      }}
    >
      <span className="chat-model-label" id="chat-model-label">
        Model
      </span>
      <button
        ref={triggerRef}
        type="button"
        className="chat-model-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="chat-model-menu"
        aria-labelledby="chat-model-label"
        aria-activedescendant={
          open && active >= 0 && models[active] ? OPTION_ID(models[active].id) : undefined
        }
        disabled={saving || models.length === 0}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span className="chat-model-value">
          {selected?.label ?? "Choose a model"}
        </span>
        <svg
          className="chat-model-chevron"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <ul className="chat-model-menu" id="chat-model-menu" role="listbox" aria-label="Model">
          {models.map((model, index) => {
            const isSelected = model.id === selectedId;
            return (
              <li
                key={model.id}
                id={OPTION_ID(model.id)}
                role="option"
                aria-selected={isSelected}
                className={`chat-model-option${index === active ? " active" : ""}${
                  isSelected ? " selected" : ""
                }`}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(model.id)}
              >
                <span>{model.label}</span>
                {isSelected ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {error !== null ? (
        <span role="alert" className="chat-model-err">
          {error}
        </span>
      ) : null}
    </div>
  );
}
