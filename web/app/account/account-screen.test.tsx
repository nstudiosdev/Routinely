// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { createAccountController } from "./account-screen.tsx";

// Headless account-screen tests: the screen's contract (identity from auth,
// hours pre-filled from `getSettings`, save → `putSettings`, logout → sign
// out + land on `/login`) is exercised through the exported framework-free
// controller — same precedent as Task 5's headless grid tests and Task 6's
// headless chat tests (no DOM renderer installed). The hours/model merge
// itself lives in `api-settings.ts` (Task 6, already tested); these tests
// cover the SCREEN: prefill, the save round-trip, and logout.

const PROFILE = { email: "pnasim999@gmail.com", name: "Nafiz Fuad Khan" };

const STORED = {
  settings: {
    availableHoursStart: "07:00",
    availableHoursEnd: "23:00",
    model: "nvidia/nemotron-3.5-bolt-e4b",
  },
};

function mockDeps() {
  return {
    getSettings: vi.fn(async () => structuredClone(STORED)),
    putSettings: vi.fn(async (patch: unknown) => ({
      settings: {
        availableHoursStart: "07:00",
        availableHoursEnd: "23:00",
      },
      received: patch,
    })),
    signOut: vi.fn(() => {}),
    push: vi.fn((_url: string) => {}),
  };
}

// `next/navigation` is mocked so importing the page module never touches the
// App Router (same precedent as the Task 3 headless auth tests).
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/account",
}));

describe("account-screen", () => {
  it("carries the auth identity and pre-fills hours from getSettings", async () => {
    const deps = mockDeps();
    const screen = createAccountController(PROFILE, deps);
    expect(screen.getSnapshot().loading).toBe(true);
    await screen.load();
    const snapshot = screen.getSnapshot();
    expect(snapshot.email).toBe("pnasim999@gmail.com");
    expect(snapshot.name).toBe("Nafiz Fuad Khan");
    expect(snapshot.start).toBe("07:00");
    expect(snapshot.end).toBe("23:00");
    expect(snapshot.loading).toBe(false);
    expect(snapshot.error).toBeNull();
    expect(deps.getSettings).toHaveBeenCalledTimes(1);
  });

  it("save calls putSettings with the edited hours and marks the round-trip saved", async () => {
    const deps = mockDeps();
    const screen = createAccountController(PROFILE, deps);
    await screen.load();
    screen.setHours("08:00", "22:00");
    await screen.save();
    // The screen passes both hours edges; the stored-model merge lives in
    // `api-settings.ts` (Task 6 tests pin it there).
    expect(deps.putSettings).toHaveBeenCalledTimes(1);
    expect(deps.putSettings).toHaveBeenCalledWith({
      availableHoursStart: "08:00",
      availableHoursEnd: "22:00",
    });
    const snapshot = screen.getSnapshot();
    expect(snapshot.saved).toBe(true);
    expect(snapshot.error).toBeNull();
  });

  it('a non-HH:MM value ("9") blocks save inline and never calls putSettings', async () => {
    const deps = mockDeps();
    const screen = createAccountController(PROFILE, deps);
    await screen.load();
    screen.setHours("9", "22:00");
    await expect(screen.save()).rejects.toThrow("HH:MM");
    expect(deps.putSettings).not.toHaveBeenCalled();
    expect(screen.getSnapshot().error).toMatch("HH:MM");
    expect(screen.getSnapshot().saved).toBe(false);
  });

  it("logout signs out and lands on /login", () => {
    const deps = mockDeps();
    const screen = createAccountController(PROFILE, deps);
    screen.logout();
    expect(deps.signOut).toHaveBeenCalledTimes(1);
    expect(deps.push).toHaveBeenCalledTimes(1);
    expect(deps.push).toHaveBeenCalledWith("/login");
    expect(screen.getSnapshot().loggedOut).toBe(true);
  });

  it("a getSettings failure surfaces inline and keeps the screen usable", async () => {
    const deps = mockDeps();
    deps.getSettings = vi.fn(async () => {
      throw new Error("settings unavailable");
    });
    const screen = createAccountController(PROFILE, deps);
    await screen.load();
    const snapshot = screen.getSnapshot();
    expect(snapshot.loading).toBe(false);
    expect(snapshot.error).toMatch("settings unavailable");
    // Identity is still present — the failure never blanks the profile.
    expect(snapshot.email).toBe("pnasim999@gmail.com");
  });
});
