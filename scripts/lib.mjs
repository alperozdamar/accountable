// Shared helpers for the npm scripts: run commands without a shell, so they
// behave the same on Mac, Linux and Windows.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isWindows = process.platform === "win32";

/** The name of an npm-installed binary, with .cmd on Windows. */
export function bin(name) {
  return isWindows ? `${name}.cmd` : name;
}

/** Run a command to completion, inheriting the terminal. Resolves with the exit code. */
export function run(command, args, options = {}) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit",
      // .cmd files need a shell on Windows; the arguments here are fixed, not user input.
      shell: isWindows && command.endsWith(".cmd"),
      ...options,
      env: { ...process.env, ...(options.env ?? {}) },
    });
    child.on("error", (err) => {
      console.error(`Could not start ${command}: ${err.message}`);
      resolve(1);
    });
    child.on("exit", (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  });
}

/** Stop with a plain message if Node is too old or uv is missing. */
export function checkTools() {
  const major = Number(process.versions.node.split(".")[0]);
  if (major < 24) {
    console.error(
      `Accountable needs Node.js 24 or later, and this is Node.js ${process.versions.node}.\n` +
        "Install the current LTS from https://nodejs.org and try again. See docs/STATUS.md.",
    );
    process.exit(1);
  }
  const uv = spawnSync("uv", ["--version"], { stdio: "ignore" });
  if (uv.error || uv.status !== 0) {
    console.error(
      "Accountable needs uv, the Python package manager, and it isn't installed.\n" +
        "Install it from https://docs.astral.sh/uv/getting-started/installation/ and try again. See docs/STATUS.md.",
    );
    process.exit(1);
  }
}
