import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import indexHtml from "../../index.html?raw";
import { setDeviceDark } from "../test/colorScheme";
import { applyChoice, currentTheme, followDeviceTheme, readStoredChoice, resolveTheme, THEME_KEY } from "./theme";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});

afterEach(() => vi.restoreAllMocks());

describe("readStoredChoice", () => {
  it("is light when nothing is stored", () => {
    expect(readStoredChoice()).toBe("light");
  });

  it.each(["dark", "system"])("keeps a stored %s", (value) => {
    localStorage.setItem(THEME_KEY, value);
    expect(readStoredChoice()).toBe(value);
  });

  it.each(["light", "", "DARK", "blue", "null"])("is light for the stored value %j", (value) => {
    localStorage.setItem(THEME_KEY, value);
    expect(readStoredChoice()).toBe("light");
  });

  it("is light when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(readStoredChoice()).toBe("light");
  });
});

describe("resolveTheme", () => {
  it("returns light and dark as they are", () => {
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
  });

  it("follows the device for System", () => {
    expect(resolveTheme("system")).toBe("light");
    setDeviceDark(true);
    expect(resolveTheme("system")).toBe("dark");
  });
});

describe("applyChoice", () => {
  it("sets the attribute and stores the choice", () => {
    applyChoice("dark");
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  });

  it("stores System but shows what the device is using", () => {
    setDeviceDark(true);
    applyChoice("system");
    expect(currentTheme()).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("system");
  });

  it("still applies the mode when storage throws", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => applyChoice("dark")).not.toThrow();
    expect(currentTheme()).toBe("dark");
  });
});

describe("followDeviceTheme", () => {
  it("changes the mode with the device while System is chosen", () => {
    const stop = followDeviceTheme();
    applyChoice("system");
    setDeviceDark(true);
    expect(currentTheme()).toBe("dark");
    setDeviceDark(false);
    expect(currentTheme()).toBe("light");
    stop();
  });

  it("leaves a fixed choice alone", () => {
    const stop = followDeviceTheme();
    applyChoice("light");
    setDeviceDark(true);
    expect(currentTheme()).toBe("light");
    stop();
  });

  it("stops when told to", () => {
    const stop = followDeviceTheme();
    applyChoice("system");
    stop();
    setDeviceDark(true);
    expect(currentTheme()).toBe("light");
  });
});

describe("index.html", () => {
  it("reads the same storage key as the app, before the app loads", () => {
    expect(indexHtml).toContain(`localStorage.getItem("${THEME_KEY}")`);
    expect(indexHtml.indexOf("localStorage")).toBeLessThan(indexHtml.indexOf("/src/main.tsx"));
  });

  it("understands System", () => {
    expect(indexHtml).toContain('"system"');
    expect(indexHtml).toContain("prefers-color-scheme: dark");
  });
});
