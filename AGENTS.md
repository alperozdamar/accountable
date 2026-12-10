# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

- `npm test` from the repo root runs every test: backend unit tests (pytest), frontend unit tests (Vitest), then end-to-end tests (Playwright with installed Chrome). It stops at the first failing suite and exits non-zero.
- Run `npm test` before saying a piece of work is done, and fix failures until it passes. Don't skip, delete or weaken a test to make it pass.
- It needs Node 24 or later and uv. If plain `node` is older, put `/opt/homebrew/opt/node@24/bin` first on `PATH`.
- Tests never touch `data/accountable.db`: backend tests use temp files, and e2e uses `data/e2e.db` on ports 8001 and 5174.
