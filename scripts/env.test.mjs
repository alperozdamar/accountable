import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { missingSettings, parseEnv, REQUIRED_SETTINGS, strippedEnv } from "./env.mjs";

test("parseEnv reads values, quotes, export and comments", () => {
  const values = parseEnv(
    ["# a comment", "", "A=1", 'B="two words"', "C='x'", "export D=4", "E = spaced ", "not a line"].join("\n"),
  );
  assert.deepEqual(values, { A: "1", B: "two words", C: "x", D: "4", E: "spaced" });
});

test("missingSettings names each required setting that has no value", () => {
  assert.deepEqual(missingSettings({}, {}), REQUIRED_SETTINGS);
  assert.deepEqual(missingSettings({ DATABASE_URL: "x" }, { SUPABASE_URL: "y" }), ["SUPABASE_PUBLISHABLE_KEY"]);
  assert.deepEqual(missingSettings({ DATABASE_URL: "", SUPABASE_URL: "y" }, { SUPABASE_PUBLISHABLE_KEY: "k" }), [
    "DATABASE_URL",
  ]);
  assert.deepEqual(missingSettings({ DATABASE_URL: "a", SUPABASE_URL: "b", SUPABASE_PUBLISHABLE_KEY: "c" }, {}), []);
});

test("strippedEnv leaves the settings out of a child process", () => {
  const child = spawnSync(process.execPath, ["-e", "console.log(JSON.stringify(Object.keys(process.env)))"], {
    env: { ...{ DATABASE_URL: "x", SUPABASE_URL: "y", ALLOWED_HOSTS: "z", KEEP: "1" }, ...strippedEnv() },
    encoding: "utf8",
  });
  const keys = JSON.parse(child.stdout);
  assert.ok(keys.includes("KEEP"));
  for (const name of ["DATABASE_URL", "SUPABASE_URL", "ALLOWED_HOSTS"]) assert.ok(!keys.includes(name), name);
});
