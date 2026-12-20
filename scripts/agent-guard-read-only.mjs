// PreToolUse hook for the reviewer subagent: lets its Bash tool run only commands that read.
// A blocked command exits 2, and the message on stderr tells the agent what it can run.
import { pathToFileURL } from "node:url";

const GIT_READ = new Set([
  "diff", "log", "show", "status", "ls-files", "ls-tree", "rev-parse", "rev-list", "merge-base",
  "blame", "cat-file", "shortlog", "describe", "name-rev", "grep", "branch", "tag", "remote",
]);
const GIT_BRANCH_FLAGS = new Set([
  "--show-current", "--list", "-l", "-a", "-r", "-v", "-vv", "--contains", "--merged", "--no-merged", "--all", "--remotes",
]);
const GIT_BLOCKED_FLAGS = ["--output", "--ext-diff", "--textconv", "-O", "--open-files-in-pager"];
const PLAIN_READ = new Set([
  "grep", "rg", "ls", "cat", "head", "tail", "wc", "sort", "cut", "tr", "diff", "pwd", "echo",
  "basename", "dirname", "stat", "file", "find", "tree", "true",
]);
const WRITE_FLAGS = ["-o", "--output", "--pre", "--pre-glob"]; // sort and tree write to a file, rg runs a program
const FIND_BLOCKED = ["-exec", "-execdir", "-ok", "-okdir", "-delete", "-fprint", "-fprint0", "-fprintf", "-fls"];
const OK_REDIRECTS = [">&1", ">/dev/null", ">&2"];

export const ALLOWED_HELP =
  "Allowed: git diff, log, show, status, ls-files, ls-tree, rev-parse, rev-list, merge-base, blame, cat-file, shortlog, describe, grep, " +
  "git branch/tag/remote that only list; grep, rg, ls, cat, head, tail, wc, sort, cut, tr, diff, pwd, echo, basename, dirname, stat, file, " +
  "find (without -exec or -delete), tree. Join them with | && || or ;. No redirects (> or >>), no $( ) or backticks, no variable prefixes.";

// Splits a command into segments and words, honouring quotes. Returns null if it has anything that could write or run another command.
export function parse(command) {
  const segments = [];
  let words = [];
  let word = "";
  let started = false;
  let quote = null;
  const endWord = () => {
    if (started) words.push(word);
    word = "";
    started = false;
  };
  const endSegment = () => {
    endWord();
    if (words.length) segments.push(words);
    words = [];
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    const rest = command.slice(i);
    if (quote === "'") {
      if (c === "'") quote = null;
      else word += c;
    } else if (quote === '"') {
      if (c === "`" || rest.startsWith("$(")) return null;
      if (c === '"') quote = null;
      else word += c;
    } else if (c === "'" || c === '"') {
      quote = c;
      started = true;
    } else if (c === "`" || rest.startsWith("$(") || rest.startsWith("<(") || c === "\\") {
      return null;
    } else if (c === ">") {
      const ok = OK_REDIRECTS.find((r) => rest.startsWith(r));
      if (!ok) return null;
      i += ok.length - 1;
      // a bare "2" in front of the redirect belongs to it, not to the command
      if (word === "2" || word === "1") {
        word = "";
        started = false;
      }
    } else if (c === "|" || c === ";" || c === "&" || c === "\n") {
      endSegment();
    } else if (c === " " || c === "\t") {
      endWord();
    } else {
      word += c;
      started = true;
    }
  }
  if (quote) return null;
  endSegment();
  return segments;
}

function checkGit(args) {
  const [sub, ...flags] = args;
  if (!GIT_READ.has(sub)) return `git ${sub ?? ""} isn't a read-only command`.replace("  ", " ");
  const bad = flags.find((f) => GIT_BLOCKED_FLAGS.some((b) => f === b || f.startsWith(`${b}=`)));
  if (bad) return `git ${sub} ${bad} can write or run another program`;
  const listing = flags.every((f) => GIT_BRANCH_FLAGS.has(f) || !f.startsWith("-"));
  if (sub === "branch" && !(flags.length === 0 || (listing && flags.some((f) => f.startsWith("-")))))
    return "git branch can only list branches";
  if (sub === "tag" && !flags.some((f) => f === "-l" || f === "--list") && flags.length > 0)
    return "git tag can only list tags";
  if (sub === "remote" && flags.some((f) => !["-v", "--verbose", "show", "get-url"].includes(f) && !f.startsWith("-")))
    return "git remote can only list remotes";
  return null;
}

function checkSegment(words) {
  const [name, ...args] = words;
  if (name === "git") return checkGit(args);
  if (!PLAIN_READ.has(name)) return `${name} isn't a command that only reads`;
  if (name === "find" && args.some((a) => FIND_BLOCKED.includes(a))) return "find can't run commands or delete";
  if (args.some((a) => WRITE_FLAGS.some((w) => a === w || a.startsWith(`${w}=`)))) return `${name} can write a file or run a program with that flag`;
  return null;
}

// Returns null if every part of the command only reads, or the reason it was stopped.
export function check(command) {
  const segments = parse(command);
  if (!segments) return "it has a redirect, command substitution, backslash or unclosed quote";
  if (!segments.length) return "it is empty";
  for (const words of segments) {
    const reason = checkSegment(words);
    if (reason) return reason;
  }
  return null;
}

async function main() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  const command = JSON.parse(data || "{}").tool_input?.command;
  if (typeof command !== "string") return;
  const reason = check(command);
  if (reason) {
    console.error(`Blocked: ${reason}. The reviewer only reads. ${ALLOWED_HELP}`);
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
