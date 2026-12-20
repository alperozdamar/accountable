// npm test: pytest, then Vitest, then Playwright. Stops at the first failure.
//   --coverage  fail if unit test coverage is under 80% (backend and frontend)
//   --unit      skip the end-to-end tests
import { bin, checkTools, run } from "./lib.mjs";

checkTools();

const coverage = process.argv.includes("--coverage");
const unitOnly = process.argv.includes("--unit");

const steps = [
  ["Backend tests (pytest)", "uv", ["run", "pytest", ...(coverage ? ["--cov"] : [])]],
  ["Script tests (node --test)", "node", ["--test", "scripts/*.test.mjs"]],
  ["Frontend tests (Vitest)", bin("npm"), ["test", "-w", "frontend", ...(coverage ? ["--", "--coverage"] : [])]],
];
if (!unitOnly) {
  steps.push(["End-to-end tests (Playwright)", bin("npx"), ["playwright", "test", "-c", "e2e/playwright.config.ts"]]);
}

if ((await run("uv", ["sync", "--quiet"])) !== 0) process.exit(1);

for (const [name, command, args] of steps) {
  console.log(`\n=== ${name} ===\n`);
  const code = await run(command, args);
  if (code !== 0) {
    console.error(`\n${name} failed.`);
    process.exit(code);
  }
}
console.log("\nAll tests passed.");
