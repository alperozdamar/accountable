# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what Accountable is and does today. Read it first, before anything else.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change. Only the person edits it; suggest changes instead of making them.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy every change is checked against before it merges

Update `docs/STATUS.md` when you finish a piece of work

## Changes

- Each change has its own folder, `docs/changes/<branch name>/`, named after the git branch it's built on. It holds the change's `intent.md` (what to change and why, agreed at Plan) and `plan.md` (how to build it, written at Build).
- Read only the current change's folder: the one named after the branch you're on. The other folders are finished changes, kept as history. Don't read them or follow them; what they built is already in `docs/spec.md`.
- `docs/spec.md` is the authority on how the product behaves. At Design, update it to describe the product as it will be once the current change merges. If the intent and the spec disagree, ask the person rather than pick one.

## Testing

- `npm test` from the repo root runs every test: backend unit tests (pytest), frontend unit tests (Vitest), then end-to-end tests (Playwright with installed Chrome). It stops at the first failing suite and exits non-zero.
- Run `npm test` before saying a piece of work is done, and fix failures until it passes. Don't skip, delete or weaken a test to make it pass.
- It needs Node 24 or later and uv. If plain `node` is older, put `/opt/homebrew/opt/node@24/bin` first on `PATH`.
- Tests never touch `data/accountable.db`: backend tests use temp files, and e2e uses `data/e2e.db` on ports 8001 and 5174.
