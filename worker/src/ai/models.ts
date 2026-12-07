import { HttpError } from "../middleware/auth";

// Types ------------------------------------------------------------------------

/** One selectable model: NIM id, human-readable label, capability slot. */
export interface ModelSpec {
  id: string;
  label: string;
  kind: "text" | "vision";
}

// Registry ---------------------------------------------------------------------

/**
 * Code-level allowlist (spec §3.2): the nemotron-only candidate set confirmed
 * by the 2026-12-07 live probe — four text models plus the vision model.
 * Non-nemotron candidates (gemma/mistral/glm) are dead on this account and
 * were dropped by the user-approved Task 6.5 amendment. No free-form model
 * string ever reaches NIM — `resolveModel` rejects anything absent here with
 * 422.
 */
export const REGISTRY: readonly ModelSpec[] = [
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b",
    label: "Nemotron 3 Ultra 550B",
    kind: "text",
  },
  {
    id: "nvidia/nemotron-3.5-lightning-30b-a3b",
    label: "Nemotron 3.5 Lightning 30B",
    kind: "text",
  },
  {
    id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    label: "Nemotron 3 Nano Omni 30B (reasoning)",
    kind: "text",
  },
  {
    id: "nvidia/nemotron-3.5-bolt-e4b",
    label: "Nemotron 3.5 Bolt",
    kind: "text",
  },
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    label: "Nemotron 3.5 Super VL 120B",
    kind: "vision",
  },
];

/**
 * Default selection (spec §3.2): the bake-off incumbent until Task 5's
 * winner replaces this constant. `gateway.ts` keeps its own `DEFAULT_MODEL`
 * for now — this constant only drives the settings preference.
 */
export const DEFAULT_MODEL_ID = "nvidia/nemotron-3-ultra-550b-a55b";

/** Resolved once at module load; throws early if the default left `REGISTRY`. */
const DEFAULT_SPEC: ModelSpec = (() => {
  const spec = REGISTRY.find((candidate) => candidate.id === DEFAULT_MODEL_ID);
  if (spec === undefined) {
    throw new Error(`DEFAULT_MODEL_ID "${DEFAULT_MODEL_ID}" missing from REGISTRY`);
  }
  return spec;
})();

// Resolution -------------------------------------------------------------------

/**
 * Validates a client-supplied model id against the allowlist.
 *
 * - `undefined` → the default spec (callers treat "no preference" as default).
 * - a known id → its spec (the canonical entry from `REGISTRY`).
 * - anything else → throws `HttpError(422, "unknown model")` before any
 *   gateway call or persistence happens.
 */
export function resolveModel(id: string | undefined): ModelSpec {
  if (id === undefined) return DEFAULT_SPEC;
  const spec = REGISTRY.find((candidate) => candidate.id === id);
  if (spec === undefined) throw new HttpError(422, "unknown model");
  return spec;
}
