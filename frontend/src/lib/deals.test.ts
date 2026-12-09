import { describe, expect, it } from "vitest";
import { expectedRevenue, isLate } from "./deals";

describe("late rule", () => {
  const today = "2026-12-09";
  it("marks open deals past their close date", () => {
    for (const stage of ["new", "qualified", "proposal", "negotiation"] as const) {
      expect(isLate(stage, "2026-12-08", today)).toBe(true);
      expect(isLate(stage, "2026-12-09", today)).toBe(false);
      expect(isLate(stage, "2027-01-01", today)).toBe(false);
    }
  });
  it("never marks closed deals", () => {
    expect(isLate("won", "2026-01-01", today)).toBe(false);
    expect(isLate("lost", "2026-01-01", today)).toBe(false);
  });
});

describe("expected revenue", () => {
  it("is value times probability", () => {
    expect(expectedRevenue(20000, 50)).toBe(10000);
    expect(expectedRevenue(48500, 25)).toBe(12125);
    expect(expectedRevenue(10000, 0)).toBe(0);
  });
});
