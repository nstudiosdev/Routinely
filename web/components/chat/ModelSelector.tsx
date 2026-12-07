// Model selector (mockup header slot): dropdown listing `GET /api/models`.
// Selection persists via settings PUT — `putSettings` GETs the current hours
// first and PUTs hours + model together (PUT 422s without hours). The chosen
// id is used as `model` on each chat request.

"use client";

import { useEffect, useState } from "react";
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

export default function ModelSelector({
  value,
  onSelect,
}: {
  value: string | null;
  onSelect: (model: string) => void;
}): React.ReactElement {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [registryDefault, setRegistryDefault] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  async function handleChange(id: string): Promise<void> {
    if (id === (value ?? registryDefault) || saving) return;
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

  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <select
        className="btn ghost small"
        aria-label="Model"
        value={value ?? registryDefault}
        disabled={saving || models.length === 0}
        onChange={(event) => void handleChange(event.target.value)}
      >
        {models.map((model) => (
          <option key={model.id} value={model.id}>
            {model.label}
          </option>
        ))}
      </select>
      {error !== null ? (
        <span role="alert" className="add-err">
          {error}
        </span>
      ) : null}
    </label>
  );
}
