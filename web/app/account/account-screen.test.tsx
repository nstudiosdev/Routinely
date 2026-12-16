// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect, vi } from "vitest";
import { createAccountController } from "./account-screen.tsx";

// Headless account-screen tests: identity from auth and logout → sign out +
// land on `/login`. The manual available-hours editor is gone, so its old
// prefill/save tests were removed with it.

const PROFILE = { email: "pnasim999@gmail.com", name: "Nafiz Fuad Khan" };

function mockDeps() {
  return {
    signOut: vi.fn(() => {}),
    push: vi.fn(),
  };
}

// `next/navigation` is mocked so importing the page module never touches the
// App Router (same precedent as the Task 3 headless auth tests).
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/account",
}));

describe("account-screen", () => {
  it("carries the auth identity and follows profile resolution", () => {
    const deps = mockDeps();
    const screen = createAccountController(null, deps);
    expect(screen.getSnapshot().email).toBe("");

    screen.setProfile(PROFILE);
    const snapshot = screen.getSnapshot();
    expect(snapshot.email).toBe("pnasim999@gmail.com");
    expect(snapshot.name).toBe("Nafiz Fuad Khan");
    expect(snapshot.loggedOut).toBe(false);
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
});
