// `vitest` is provided by the brief-mandated `npx vitest` runner (fetched to the
// npm cache, NOT a package.json dep per the no-new-deps constraint), so its
// type declarations are unavailable to tsc.
// @ts-expect-error TS2307: see above — the import resolves at test time.
import { describe, it, expect } from "vitest";
import { buildRecurRule } from "./rrule.ts";

describe("rrule", () => {
  it("[0] builds a Sunday-only weekly rule", () => {
    expect(buildRecurRule([0])).toBe("FREQ=WEEKLY;BYDAY=SU");
  });

  it("[0,6] builds a weekend rule in day order", () => {
    expect(buildRecurRule([0, 6])).toBe("FREQ=WEEKLY;BYDAY=SU,SA");
  });

  it("[1,3,5] builds a Mon/Wed/Fri rule", () => {
    expect(buildRecurRule([1, 3, 5])).toBe("FREQ=WEEKLY;BYDAY=MO,WE,FR");
  });

  it("[] returns null so the form blocks submit (mirrors the worker 1-7 rule)", () => {
    expect(buildRecurRule([])).toBeNull();
  });
});
