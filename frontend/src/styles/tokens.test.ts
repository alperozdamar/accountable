import { describe, expect, it } from "vitest";
import tokensCss from "./tokens.css?raw";

const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;

// Every source file except tokens.css itself and the tests.
const SOURCES = import.meta.glob(["../**/*.{ts,tsx,css}", "!../**/*.test.{ts,tsx}", "!../**/tokens.css"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

function darkOverrides(css: string): string[] {
  const block = css.match(/:root\[data-theme="dark"\]\s*{([\s\S]*?)\n}/);
  return [...(block?.[1] ?? "").matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]);
}

describe("colors live in tokens.css", () => {
  it("finds the source files to check", () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(20);
    expect(Object.keys(SOURCES).some((path) => path.endsWith("app.css"))).toBe(true);
  });

  it.each(Object.entries(SOURCES))("%s holds no color literal", (_path, source) => {
    const offending = source.split("\n").filter((line) => COLOR_LITERAL.test(line));
    expect(offending).toEqual([]);
  });

  it("defines every token the dark block overrides in the light block too", () => {
    const light = new Set([...tokensCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
    const overrides = darkOverrides(tokensCss);
    expect(overrides.length).toBeGreaterThan(20);
    for (const name of overrides) expect(light.has(name)).toBe(true);
  });
});
