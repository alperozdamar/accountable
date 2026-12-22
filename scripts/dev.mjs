// npm run dev: start the API and the web app together.
import { missingSettings } from "./env.mjs";
import { bin, checkTools, run } from "./lib.mjs";

checkTools();

// Fail early, naming what is missing, before anything starts (R77). Settings come from the
// environment or the git-ignored .env; see .env.example.
const missing = missingSettings();
if (missing.length) {
  console.error(
    `Accountable can't start: ${missing.join(", ")} ${missing.length === 1 ? "is" : "are"} not set.\n` +
      "Copy .env.example to .env and fill them in (see the README), or set them in your environment.",
  );
  process.exit(1);
}

if ((await run("uv", ["sync"])) !== 0) process.exit(1);

console.log("\nStarting Accountable. Open http://127.0.0.1:5173 in your browser.\n");

const code = await run(bin("npx"), [
  "concurrently",
  "--kill-others",
  "--names",
  "api,web",
  "--prefix-colors",
  "cyan,green",
  "uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend",
  "npm run dev -w frontend",
]);
process.exit(code);
