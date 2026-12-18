import { describe, expect, it } from "vitest";
import {
  dateLong,
  dateMedium,
  dateShort,
  isoDay,
  isoMinute,
  money,
  moneyShort,
  monthLabel,
  parseDay,
  percent,
  plural,
  when,
} from "./format";

describe("money", () => {
  it("shows whole dollars with the currency", () => {
    expect(money(48500)).toBe("$48,500");
    expect(money(0)).toBe("$0");
    expect(money(1807500)).toBe("$1,807,500");
    expect(money(31800.5)).toBe("$31,801");
  });

  it("shortens for charts and tiles", () => {
    expect(moneyShort(1_200_000)).toBe("$1.2M");
    expect(moneyShort(1_807_500)).toBe("$1.81M");
    expect(moneyShort(120_000)).toBe("$120k");
    expect(moneyShort(48_500)).toBe("$48.5k");
    expect(moneyShort(50_000)).toBe("$50k");
    expect(moneyShort(950)).toBe("$950");
    expect(moneyShort(0)).toBe("$0");
  });

  it("keeps the sign of a negative amount when shortening", () => {
    expect(moneyShort(-48_500)).toBe("-$48.5k");
  });
});

describe("dates", () => {
  const now = new Date(2026, 11, 9, 15, 0);

  it("formats plain dates", () => {
    expect(dateMedium("2026-12-09")).toBe("Dec 9, 2026");
    expect(dateShort("2026-11-20", now)).toBe("Nov 20");
    expect(dateShort("2027-02-07", now)).toBe("Feb 7");
    expect(dateShort("2028-02-07", now)).toBe("Feb 7, 2028");
    expect(dateLong(now)).toBe("Wednesday 9 December 2026");
    expect(monthLabel("2026-01")).toBe("Jan");
    expect(monthLabel("2026-01", true)).toBe("January 2026");
  });

  it("says when something happened in plain words", () => {
    expect(when("2026-12-09T10:42:00", now)).toBe("Today, 10:42");
    expect(when("2026-12-08T14:20:00", now)).toBe("Yesterday, 14:20");
    expect(when("2026-12-03T11:05:00", now)).toBe("Dec 3, 11:05");
    expect(when("2025-12-03T11:05:00", now)).toBe("Dec 3, 2025, 11:05");
  });
});

describe("dates for the API and inputs", () => {
  it("reads a plain date as local midnight and writes local days and minutes", () => {
    const day = parseDay("2026-12-09");
    expect([day.getFullYear(), day.getMonth(), day.getDate(), day.getHours()]).toEqual([2026, 11, 9, 0]);
    const moment = new Date(2026, 11, 9, 7, 5);
    expect(isoDay(moment)).toBe("2026-12-09");
    expect(isoMinute(moment)).toBe("2026-12-09T07:05");
  });
});

describe("unreadable dates", () => {
  it("show as blank rather than as an error", () => {
    expect(dateMedium("not a date")).toBe("");
    expect(dateShort("not a date")).toBe("");
    expect(when("not a date")).toBe("");
  });
});

describe("other formats", () => {
  it("formats percents and counts", () => {
    expect(percent(0.652)).toBe("65%");
    expect(plural(1, "deal")).toBe("1 deal");
    expect(plural(3, "activity", "activities")).toBe("3 activities");
  });
});
