import { describe, expect, it } from "vitest";
import CSS from "./tokens.css?raw";

type Tokens = Record<string, string>;

function declarations(block: string): Tokens {
  return Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

const LIGHT = declarations(CSS.match(/:root\s*{([\s\S]*?)\n}/)![1]);
const DARK = { ...LIGHT, ...declarations(CSS.match(/:root\[data-theme="dark"\]\s*{([\s\S]*?)\n}/)?.[1] ?? "") };

function resolve(tokens: Tokens, name: string): string {
  const value = tokens[name];
  const ref = value?.match(/^var\((--[\w-]+)\)$/);
  return ref ? resolve(tokens, ref[1]) : value;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(tokens: Tokens, foreground: string, background: string): number {
  const [a, b] = [foreground, background].map((n) => luminance(resolve(tokens, n)));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
const SURFACES = ["--page", "--panel", "--column", "--hover"];

// Text pairings that must reach 4.5:1: [text token, background token].
const TEXT: [string, string][] = [
  ...SURFACES.flatMap((s): [string, string][] => [
    ["--ink", s],
    ["--muted", s],
  ]),
  ["--ink", "--soft"],
  ["--muted", "--soft"],
  ["--sea-green-ink", "--panel"],
  ["--sea-green-ink", "--sea-green-soft"],
  ["--raspberry-ink", "--panel"],
  ["--raspberry-ink", "--page"],
  ["--raspberry-ink", "--raspberry-soft"],
  ["--system-ink", "--panel"],
  ["--on-primary", "--sea-green"],
  ["--on-primary", "--primary-hover"],
  ["--on-danger", "--danger"],
  ["--on-danger", "--danger-hover"],
  ["--on-toast", "--toast"],
  ["--chart-axis", "--panel"],
  ...STAGES.flatMap((s): [string, string][] => [
    [`--stage-${s}-ink`, `--stage-${s}-soft`],
    [`--stage-${s}-ink`, "--panel"],
  ]),
  ...["marigold", "coral", "cerulean"].map((c): [string, string] => [`--${c}-ink`, `--${c}-soft`]),
];

// The brand's own text colors on its stage fills. White on Cerulean and Raspberry is the known
// exception (docs/STATUS.md), so it is named here and nothing else may join it.
const KNOWN_EXCEPTIONS = ["--stage-qualified-on on --stage-qualified", "--stage-lost-on on --stage-lost"];
const ON_FILL: [string, string][] = STAGES.map((s) => [`--stage-${s}-on`, `--stage-${s}`]);

// Parts of charts, which need 3:1 against the panel. Checked in dark mode only: light mode's
// line (#06b386 on white) is kept as it was, because light mode must not change.
const GRAPHICS: [string, string][] = [
  ["--chart-line", "--panel"],
  ["--chart-bar", "--panel"],
];

describe.each([
  ["light", LIGHT],
  ["dark", DARK],
])("%s mode contrast", (_mode, tokens) => {
  it.each(TEXT)("%s on %s reaches 4.5:1", (text, background) => {
    expect(ratio(tokens, text, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(ON_FILL.filter(([t, b]) => !KNOWN_EXCEPTIONS.includes(`${t} on ${b}`)))(
    "%s on %s reaches 4.5:1",
    (text, fill) => {
      expect(ratio(tokens, text, fill)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe("the known exceptions", () => {
  it.each(KNOWN_EXCEPTIONS)("%s is the same in both modes", (pairing) => {
    const [text, fill] = pairing.split(" on ");
    expect(resolve(DARK, text)).toBe(resolve(LIGHT, text));
    expect(resolve(DARK, fill)).toBe(resolve(LIGHT, fill));
  });
});

describe("dark mode", () => {
  it.each(GRAPHICS)("%s against %s reaches 3:1", (part, background) => {
    expect(ratio(DARK, part, background)).toBeGreaterThanOrEqual(3);
  });

  it("uses the brand's surfaces and ink", () => {
    expect(resolve(DARK, "--page")).toBe("#04232e");
    expect(resolve(DARK, "--panel")).toBe("#000000");
    expect(resolve(DARK, "--ink")).toBe("#cdd8db");
  });
});
