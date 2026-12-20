import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { check } from "./agent-guard-read-only.mjs";

const allowed = [
  "git diff --merge-base main",
  "git diff --stat --merge-base main | head -50",
  "git log --oneline main..HEAD",
  "git show abc123",
  "git branch --show-current",
  "git branch",
  "git ls-files --others --exclude-standard",
  "git status --short && git log -3",
  'grep -rn "a|b;c > d" docs',
  "grep -rn foo backend 2>/dev/null",
  "git log main..HEAD 2>&1 | wc -l",
  "ls docs/changes\ncat docs/REVIEW.md",
  "find . -name '*.py'",
  "git tag --list",
  "echo '$(not run)'",
];

const blocked = [
  "git commit -m x",
  "git checkout main",
  "git stash",
  "git push",
  "git branch -D old",
  "git branch new-name",
  "git tag v1",
  "git diff --output=out.txt",
  "git grep -O vim foo",
  "git",
  "rm -rf node_modules",
  "echo hi > file",
  "echo hi >> file",
  "cat a | tee b",
  "git log; rm x",
  "git log && npm test",
  "echo $(rm x)",
  'echo "$(rm x)"',
  "echo `rm x`",
  "cat <(ls)",
  "sort -o out.txt in.txt",
  "rg --pre ./x foo",
  "find . -delete",
  "find . -exec rm {} +",
  "sed -i s/a/b/ f",
  "FOO=1 git log",
  "git log \\\n; rm x",
  'echo "unclosed',
  "",
];

for (const command of allowed) test(`allows: ${JSON.stringify(command)}`, () => assert.equal(check(command), null));
for (const command of blocked) test(`blocks: ${JSON.stringify(command)}`, () => assert.notEqual(check(command), null));

const run = (input) =>
  spawnSync("node", ["scripts/agent-guard-read-only.mjs"], { input: JSON.stringify(input), encoding: "utf8" });

test("hook exits 2 with what is allowed when it stops a command", () => {
  const result = run({ tool_input: { command: "git commit -m x" } });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Allowed:/);
});

test("hook lets a read through and ignores calls without a command", () => {
  assert.equal(run({ tool_input: { command: "git status" } }).status, 0);
  assert.equal(run({ tool_input: {} }).status, 0);
});
