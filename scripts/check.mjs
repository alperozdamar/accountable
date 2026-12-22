// npm run check: formatting, lint, complexity, types, secrets, then every test with coverage.
// npm run check:quick (--quick) does the same without the end-to-end tests.
// Every step runs, so one run shows every problem; it fails if any step failed.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { strippedEnv } from "./env.mjs";
import { bin, checkTools, root, run } from "./lib.mjs";

checkTools();
if (spawnSync("gitleaks", ["version"], { stdio: "ignore" }).status !== 0) {
  console.error(
    "npm run check needs gitleaks, and it isn't installed.\n" +
      "Mac: brew install gitleaks. Windows: winget install -e --id Gitleaks.Gitleaks.",
  );
  process.exit(1);
}

const quick = process.argv.includes("--quick");
const npx = bin("npx");
const frontend = { cwd: path.join(root, "frontend") };

const steps = [
  ["Formatting, frontend (Prettier)", npx, ["prettier", "--check", "."]],
  ["Formatting, backend (ruff format)", "uv", ["run", "ruff", "format", "--check", "backend"]],
  ["Lint and complexity, frontend (ESLint)", npx, ["eslint", ".", "--max-warnings", "0"], frontend],
  ["Lint and complexity, backend (ruff check)", "uv", ["run", "ruff", "check", "backend"]],
  ["Types, frontend (tsc)", npx, ["tsc", "-b"], frontend],
  ["Types, backend (ty)", "uv", ["run", "ty", "check", "backend"]],
  ["Secrets, files on disk (gitleaks)", "gitleaks", ["dir", ".", "--no-banner", "--redact"]],
  ["Secrets, git history (gitleaks)", "gitleaks", ["git", ".", "--no-banner", "--redact"]],
  ["Tests with coverage", "node", ["scripts/test.mjs", "--coverage", ...(quick ? ["--unit"] : [])]],
];

if ((await run("uv", ["sync", "--quiet"])) !== 0) process.exit(1);

const failed = [];
for (const [name, command, args, options] of steps) {
  console.log(`\n=== ${name} ===\n`);
  // No step sees the real database or Supabase settings, so a check never depends on a `.env`.
  const code = await run(command, args, { ...options, env: strippedEnv() });
  if (code !== 0) failed.push(name);
}

if (failed.length) {
  console.error(`\nnpm run check${quick ? ":quick" : ""} failed:\n${failed.map((f) => `  - ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`\nnpm run check${quick ? ":quick" : ""}: everything passed.`);
