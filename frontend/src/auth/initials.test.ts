import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letters of two name parts split at a dot", () => {
    expect(initials("ann.able@x.com")).toBe("AA");
  });

  it("takes the first two letters of a single part", () => {
    expect(initials("sam@x.com")).toBe("SA");
  });

  it("uses only the first two parts, split at dashes and underscores too", () => {
    expect(initials("jo_ann-lee@x.com")).toBe("JA");
  });

  it("gives one letter for a one-letter name", () => {
    expect(initials("j@x.com")).toBe("J");
  });
});
