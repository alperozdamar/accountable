// npm run dev: start the API and the web app together.
import { bin, checkTools, run } from "./lib.mjs";

checkTools();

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
