# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of what Accountable is and does today, with an index of the product areas. Read it first, before anything else.
- `docs/specs/`: one file per product area, such as `docs/specs/deals.md`, holding the detail. Then read only the area files the current change touches, not all of them.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change. Only the person edits it; suggest changes instead of making them.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy every change is checked against before it merges
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Update `docs/STATUS.md` when you finish a piece of work

## Changes

- Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds the change's `intent.md` (what to change and why, agreed at Plan) and `plan.md` (how to build it, written at Build).
- Read only the current change's folder: the one named after the branch you're on. The other folders are finished changes, kept as history. Don't read them or follow them; what they built is already in `docs/spec.md` and `docs/specs/`.
- `docs/spec.md` and the area files in `docs/specs/` are the authority on how the product behaves. At Design, update every file the change affects, in the same change, to describe the product as it will be once the current change merges: the area files it touches, and `docs/spec.md` too if the summary or the index no longer matches. If a change adds a product area, add its file and a line in the index. If the intent and the spec disagree, ask the person rather than pick one.

## Checks

- `npm run check` from the repo root runs every check, and fails if any of them fails:
  - formatting: Prettier for `frontend/` and `e2e/`, and `ruff format` for `backend/`
  - lint: ESLint with the recommended TypeScript, React Hooks and accessibility rules, and `ruff check`
  - complexity: at most 15 per function (ESLint's `complexity`, ruff's `C901`)
  - types: `tsc` for the frontend and `ty` for the backend
  - secrets: gitleaks over the files on disk and the git history (`.gitleaks.toml`; only the git-ignored `.env` is allowed to hold real keys)
  - tests: `npm test` with unit test coverage of at least 80% (lines, statements, functions and branches) in both the backend and the frontend
- `npm run check:quick` does the same without the end-to-end tests. Use it while working, and `npm run check` before saying a piece of work is done.
- `npm run format` fixes the formatting.
- Fix what the checks find. Don't weaken a rule, raise a limit, lower the coverage bar or add an ignore comment to get past one; if a rule doesn't suit this project, ask the person first.
- It needs gitleaks installed (`brew install gitleaks`, or `winget install -e --id Gitleaks.Gitleaks` on Windows).

## Hooks

- A git `pre-commit` hook (lefthook, set up by `npm install`) formats the staged files, then runs lint, types and gitleaks. It skips the tests, so run `npm run check` yourself before calling work done.
- When you finish a turn, a hook runs `npm run check:quick`. If it fails, fix what it reports; it blocks once and then lets you stop.
- A hook blocks any edit to `.env` (and `.env.*`, except `.env.example`). Ask the person to change it.
- The hooks are in `lefthook.yml`, `.claude/settings.json` and `.claude/hooks/`. Don't remove or bypass them (no `--no-verify`).

## Testing

- `npm test` from the repo root runs every test: backend unit tests (pytest), frontend unit tests (Vitest), then end-to-end tests (Playwright with installed Chrome). It stops at the first failing suite and exits non-zero.
- Run `npm test` before saying a piece of work is done, and fix failures until it passes. Don't skip, delete or weaken a test to make it pass.
- It needs Node 24 or later and uv. If plain `node` is older, put `/opt/homebrew/opt/node@24/bin` first on `PATH`.
- Tests never touch `data/accountable.db`: backend tests use temp files, and e2e uses `data/e2e.db` on ports 8001 and 5174.
