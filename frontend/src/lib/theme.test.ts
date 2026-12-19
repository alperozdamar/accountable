import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { applyTheme, currentTheme, readStoredTheme, THEME_KEY } from "./theme";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => vi.restoreAllMocks());

describe("readStoredTheme", () => {
  it("is light when nothing is stored", () => {
    expect(readStoredTheme()).toBe("light");
  });

  it("is dark when dark is stored", () => {
    localStorage.setItem(THEME_KEY, "dark");
    expect(readStoredTheme()).toBe("dark");
  });

  it.each(["light", "", "DARK", "blue", "null"])("is light for the stored value %j", (value) => {
    localStorage.setItem(THEME_KEY, value);
    expect(readStoredTheme()).toBe("light");
  });

  it("is light when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredTheme()).toBe("light");
  });
});

describe("applyTheme", () => {
  it("sets the attribute and stores dark", () => {
    applyTheme("dark");
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("sets the attribute and stores light", () => {
    applyTheme("dark");
    applyTheme("light");
    expect(currentTheme()).toBe("light");
    expect(localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("still applies the mode when storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => applyTheme("dark")).not.toThrow();
    expect(currentTheme()).toBe("dark");
  });
});

describe("index.html", () => {
  it("reads the same storage key as the app, before the app loads", () => {
    expect(indexHtml).toContain(`localStorage.getItem("${THEME_KEY}")`);
    expect(indexHtml.indexOf("localStorage")).toBeLessThan(indexHtml.indexOf("/src/main.tsx"));
  });
});
