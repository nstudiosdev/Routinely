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
}

export interface PutSettingsPatch {
  availableHoursStart?: string;
  availableHoursEnd?: string;
  model?: string;
}

export async function getSettings(): Promise<{ settings: ChatSettings }> {
  return apiRequest<{ settings: ChatSettings }>("GET", "/settings");
}

export async function putSettings(
  patch: PutSettingsPatch,
): Promise<{ settings: { availableHoursStart: string; availableHoursEnd: string } }> {
  const current = await getSettings();
  const body: ChatSettings = {
    availableHoursStart:
      patch.availableHoursStart ?? current.settings.availableHoursStart,
    availableHoursEnd:
      patch.availableHoursEnd ?? current.settings.availableHoursEnd,
  };
  const model = patch.model ?? current.settings.model;
  if (model !== undefined) body.model = model;
  return apiRequest<{
    settings: { availableHoursStart: string; availableHoursEnd: string };
  }>("PUT", "/settings", body);
}
