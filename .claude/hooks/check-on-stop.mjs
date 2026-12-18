// Stop hook: when the agent finishes a turn, run `npm run check:quick`. If it fails, block the stop once
// and send the failure back, so the agent fixes it. On the next stop `stop_hook_active` is true: let it
// stop, so the hook can never loop forever.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const input = JSON.parse(await new Promise((resolve) => {
  let data = "";
  process.stdin.on("data", (chunk) => (data += chunk));
  process.stdin.on("end", () => resolve(data || "{}"));
}));

// Already sent back once this turn: let the agent stop, whatever the checks say.
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? input.cwd ?? process.cwd();
const options = { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 };

// A turn that left the working tree clean changed nothing (or the changes are committed and went
// through the pre-commit hook), so there is nothing new to check.
const status = spawnSync("git", ["status", "--porcelain"], options);
if (status.status === 0 && status.stdout.trim() === "") process.exit(0);

// Node 24 is keg-only on Homebrew (see AGENTS.md), so plain `node` may be older than npm run check needs.
const homebrewNode = "/opt/homebrew/opt/node@24/bin";
const env = existsSync(homebrewNode)
  ? { ...process.env, PATH: `${homebrewNode}${path.delimiter}${process.env.PATH ?? ""}` }
  : process.env;

const result = spawnSync("npm", ["run", "check:quick"], { ...options, env, shell: process.platform === "win32" });
if (result.status === 0) process.exit(0);

// Colour codes and the long middle of the output only get in the way: send the end, where the summary is.
const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.replace(/\x1b\[[0-9;]*m/g, "");
const reason =
  "npm run check:quick failed. Fix what it found (don't weaken a check), then finish.\n\n" + output.slice(-8000);
console.log(JSON.stringify({ decision: "block", reason }));
