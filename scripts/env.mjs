// The settings Accountable reads (R77) and helpers for the npm scripts that start or test it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { root } from "./lib.mjs";

/** The settings the app needs to start for real. */
export const REQUIRED_SETTINGS = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

/** Settings that tests and `npm run seed` must never inherit from a real `.env` or shell. */
export const STRIPPED_SETTINGS = [...REQUIRED_SETTINGS, "ALLOWED_HOSTS", "ACCOUNTABLE_TEST_AUTH"];

/** Read `KEY=value` lines, ignoring blanks and comments and removing matching quotes around a value. */
export function parseEnv(text) {
  const values = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.endsWith(value[0])) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

/** The root `.env` as an object, or an empty one if there isn't a file. */
export function readDotEnv(file = path.join(root, ".env")) {
  try {
    return parseEnv(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

/** The required settings that have no value in the environment or in `.env` (the environment wins). */
export function missingSettings(env = process.env, dotEnv = readDotEnv()) {
  return REQUIRED_SETTINGS.filter((name) => !(env[name] || dotEnv[name]));
}

/** Environment overrides that remove the settings tests and seeding must not see (undefined drops a variable). */
export function strippedEnv() {
  return Object.fromEntries(STRIPPED_SETTINGS.map((name) => [name, undefined]));
}
