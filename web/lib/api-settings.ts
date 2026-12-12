// Settings API client — mirrors `worker/src/routes/settings.ts` exactly.
//
// - `GET /api/settings` → `200 { settings: { availableHoursStart,
//   availableHoursEnd, model } }`
// - `PUT /api/settings` → `200 { settings }` (422 on a non-HH:MM value, a
//   missing hours edge, or an unknown `model`)
//
// Created here because the chat model selector is its first consumer; the
// Account screen (Task 9) imports `getSettings`/`putSettings` unchanged.
// The PUT requires BOTH hours edges (strings, strict `HH:MM`), so
// `putSettings` GETs the current settings first and merges hours + model
// before PUT — a model-only change keeps the stored hours, an hours-only
// change keeps the stored model (the smoke-proven merge contract).

import { apiRequest } from "./api.ts";

export interface ChatSettings {
  availableHoursStart: string;
  availableHoursEnd: string;
  /** Registry model id; absent on old rows, defaulted server-side. */
  model?: string;
  /** Chronotype profile (onboarding preset); null/absent = not set up yet. */
  age?: number | null;
  chronotype?: "early_bird" | "night_owl" | "custom" | null;
  sleepStart?: string;
  sleepEnd?: string;
  peakStart?: string;
  peakEnd?: string;
}

export interface PutSettingsPatch {
  availableHoursStart?: string;
  availableHoursEnd?: string;
  model?: string;
  age?: number | null;
  chronotype?: "early_bird" | "night_owl" | "custom" | null;
  sleepStart?: string | null;
  sleepEnd?: string | null;
  peakStart?: string | null;
  peakEnd?: string | null;
}

export async function getSettings(): Promise<{ settings: ChatSettings }> {
  return apiRequest<{ settings: ChatSettings }>("GET", "/settings");
}

const HHMM = /^\d{2}:\d{2}$/;
/** Grid bounds — used only when the stored hours are unset/invalid. */
const DEFAULT_HOURS_START = "07:00";
const DEFAULT_HOURS_END = "23:00";

export async function putSettings(
  patch: PutSettingsPatch,
): Promise<{ settings: { availableHoursStart: string; availableHoursEnd: string } }> {
  const current = await getSettings();
  // The worker requires BOTH hours as strict HH:MM. A fresh profile stores
  // them as "" (unset), so a model-only change must not forward "" — fall
  // back to the grid bounds; an explicit (even invalid) patch is passed
  // through so the server's validation message reaches the user.
  const storedStart = current.settings.availableHoursStart;
  const storedEnd = current.settings.availableHoursEnd;
  const body: ChatSettings = {
    availableHoursStart:
      patch.availableHoursStart ??
      (HHMM.test(storedStart) ? storedStart : DEFAULT_HOURS_START),
    availableHoursEnd:
      patch.availableHoursEnd ??
      (HHMM.test(storedEnd) ? storedEnd : DEFAULT_HOURS_END),
  };
  const model = patch.model ?? current.settings.model;
  if (model !== undefined) body.model = model;

  // Profile keys ride along only when the caller sent them: an hours-only save
  // must not clear the stored chronotype, and a preset save must not clear the
  // stored model.
  for (const key of [
    "age",
    "chronotype",
    "sleepStart",
    "sleepEnd",
    "peakStart",
    "peakEnd",
  ] as const) {
    if (patch[key] !== undefined) {
      (body as unknown as Record<string, unknown>)[key] = patch[key];
    }
  }

  return apiRequest<{
    settings: { availableHoursStart: string; availableHoursEnd: string };
  }>("PUT", "/settings", body);
}
