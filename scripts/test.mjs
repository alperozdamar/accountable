// npm test: pytest, then Vitest, then Playwright. Stops at the first failure.
import { bin, checkTools, run } from "./lib.mjs";

checkTools();

const steps = [
  ["Backend tests (pytest)", "uv", ["run", "pytest"]],
  ["Frontend tests (Vitest)", bin("npm"), ["test", "-w", "frontend"]],
  ["End-to-end tests (Playwright)", bin("npx"), ["playwright", "test", "-c", "e2e/playwright.config.ts"]],
];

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
