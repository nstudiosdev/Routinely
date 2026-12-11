// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getSettings, putSettings } from "./api-settings.ts";

// Settings merge contract (Task 6 produces, Task 9 imports unchanged): the
// worker PUT 422s without BOTH hours edges, so `putSettings` GETs the current
// settings first and PUTs hours + model together — a model-only change keeps
// the stored hours, an hours-only change keeps the stored model.

interface SeenRequest {
  url: string;
  method: string;
  body: unknown;
}

const seen: SeenRequest[] = [];

const STORED = {
  settings: {
    availableHoursStart: "07:00",
    availableHoursEnd: "23:00",
    model: "nvidia/nemotron-3.5-bolt-e4b",
  },
};

function installFetch(stored: typeof STORED = STORED): void {
  seen.length = 0;
  (globalThis as unknown as { fetch: unknown }).fetch = vi.fn(
    async (url: unknown, init?: { method?: string; body?: string }) => {
      const body = init?.body === undefined ? undefined : JSON.parse(init.body as string);
      seen.push({ url: String(url), method: init?.method ?? "GET", body });
      // PUT echoes the worker shape: `{ settings: { hours } }` (no model).
      const payload =
        (init?.method ?? "GET") === "PUT"
          ? {
              settings: {
                availableHoursStart: (body as Record<string, string>)["availableHoursStart"],
                availableHoursEnd: (body as Record<string, string>)["availableHoursEnd"],
              },
            }
          : stored;
      return {
        ok: true,
        status: 200,
        json: async () => payload,
      };
    },
  );
}

beforeEach(() => {
  installFetch();
});

describe("api-settings", () => {
  it("getSettings returns the stored window and model", async () => {
    await expect(getSettings()).resolves.toEqual(STORED);
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ method: "GET", url: "/api/settings" });
  });

  it("putSettings({model}) GETs current settings first and PUTs BOTH hours + model", async () => {
    await putSettings({ model: "nvidia/nemotron-3-ultra-550b-a55b" });

    expect(seen).toHaveLength(2);
    expect(seen[0].method).toBe("GET");
    expect(seen[1]).toMatchObject({
      method: "PUT",
      url: "/api/settings",
      body: {
        availableHoursStart: "07:00",
        availableHoursEnd: "23:00",
        model: "nvidia/nemotron-3-ultra-550b-a55b",
      },
    });
  });

  it("an hours-only change keeps the stored model in the PUT body", async () => {
    await putSettings({ availableHoursStart: "08:00", availableHoursEnd: "22:00" });

    expect(seen).toHaveLength(2);
    expect(seen[1]).toMatchObject({
      method: "PUT",
      url: "/api/settings",
      body: {
        availableHoursStart: "08:00",
        availableHoursEnd: "22:00",
        model: "nvidia/nemotron-3.5-bolt-e4b",
      },
    });
  });

  it("a model-only change with UNSET hours falls back to the grid window", async () => {
    installFetch({
      settings: { availableHoursStart: "", availableHoursEnd: "", model: "nvidia/nemotron-3.5-bolt-e4b" },
    });

    await putSettings({ model: "nvidia/nemotron-3-ultra-550b-a55b" });

    expect(seen[1]).toMatchObject({
      method: "PUT",
      body: {
        availableHoursStart: "07:00",
        availableHoursEnd: "23:00",
        model: "nvidia/nemotron-3-ultra-550b-a55b",
      },
    });
  });
});
