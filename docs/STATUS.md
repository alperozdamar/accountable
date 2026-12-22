# Status

The MVP is built, reviewed and merged into `main`. Its intent and plan are in `docs/changes/mvp/`. All tests pass: 224 pytest, 254 Vitest, 21 Playwright.

Working on `multi-user`, on its own branch: sign-in, who added what, search and a user menu. Intent and plan are in `docs/changes/multi-user/`.

- **Built (all three phases, not committed):**
  - **Sign-in:** every API route except `GET /api/health` needs a Supabase token; the sign-in screen shows when signed out and returns to the page asked for.
  - **Who added:** each record and activity stores who created and last changed it, and pages show "Added by" (or "Sample data").
  - **Search:** `GET /api/search` and a search box in a new top bar.
  - **User menu:** initials, email, theme (Light, Dark, System, now in the menu instead of the sidebar) and Sign out.
  - **Database and hosting:** Postgres through `DATABASE_URL`, `render.yaml`, `.env.example` and the README's settings.
- **Tests:** `npm run check` passes: 326 pytest (95.5% coverage), 478 Vitest, 50 Playwright. No test reaches Supabase.
- **Not done, by hand (plan's Proof):** run against a real Supabase project (confirm it signs with an asymmetric key, and that the migrations run on Postgres, which has only been compiled offline), deploy `render.yaml` on Render, and `ui-check` with the menu and search open. Review (`docs/REVIEW.md`) comes after.
- **Review fixes:** Postgres ids and foreign keys are now 64-bit (`BigInteger`, `Integer` on SQLite) in the tables and migration 0001, and the search list only shows matches for the text now in the box.
- **Worth a look:** write bodies now refuse `created_by_*` and `updated_by_*` with 422. The versions and the pip-installed uv in `render.yaml` are unchecked against a real build. A sign-in service that can't be reached has its own message, which the spec doesn't mention. `docs/STANDARDS.md` is untouched.

Before that, the harness, on branch `harness`.

- **Docs reorganized:** `docs/spec.md` now describes the whole product as it stands, including what changed after the MVP's spec (R49 to R56: the Deals stage filter, moving a contact, organizations on dashboard entries, and the security rules). Each change gets a folder `docs/changes/<branch name>/` with its own `intent.md` and `plan.md`. No code changed.
- **Coding standards:** `docs/STANDARDS.md` is yours. `AGENTS.md` points to it, and `docs/REVIEW.md` has a pass that checks each change against it.
- **Checks:** `npm run check` runs Prettier, ESLint (recommended TypeScript, React Hooks and accessibility rules), ruff format and ruff check, a complexity limit of 15 per function, tsc and ty, gitleaks over the files and the git history, and every test with at least 80% unit test coverage. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes formatting. Coverage now: backend 95.6% (with branches), frontend 98.5% statements and 95.7% branches.
  - TypeScript went from 7.0 back to 6.0.3: typescript-eslint needs TypeScript's JavaScript API, which 7.0 (the Go compiler) doesn't have yet.
  - Fixes the checks asked for, with no change in behavior: FastAPI dependencies as `Annotated` types, new rows' ids read with `RETURNING`, the seed and `create_app` split into smaller functions (the seed's output is byte-for-byte the same), the forms' starting values and save payloads pulled out of the components, `useWatch` instead of `watch`, and the focus-return hook reading its refs in a layout effect.
  - Frontend unit tests went from 31 to 254. A shared harness in `frontend/src/test/` (a fake API, sample data, `renderAt(path)`) opens the real screens.
- **Found while testing, not fixed yet:** the delete dialog's button reads "Deleting" while it is still checking linked records, and stays that way if that check fails, with no retry. The pipeline's "Add deal in Qualified" button may lose the space before "in" for some screen readers.
- **Hooks:** three, each tested.
  - A lefthook `pre-commit` hook (`lefthook.yml`, installed by `npm install` through the `prepare` script) formats the staged files, then runs ESLint, ruff check, tsc, ty and gitleaks on the staged changes. It skips the tests.
  - A Claude Code `Stop` hook (`.claude/hooks/check-on-stop.mjs`) runs `npm run check:quick` when the agent finishes a turn that left uncommitted changes, and sends a failure back to be fixed. It blocks once; when the agent stops again (`stop_hook_active`), it lets it.
  - A Claude Code `PreToolUse` hook (`.claude/hooks/block-env-edits.mjs`) blocks Edit, Write, MultiEdit and NotebookEdit on `.env` and `.env.*`, but not `.env.example`. It doesn't see edits made through shell commands such as `echo >> .env`.
- **CI:** `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks (checksum verified) and scans the files and git history, then runs `npm run check:quick`. That leaves out the end-to-end tests, so CI needs no browser and uploads no Playwright report; run `npm run check` yourself before merging.
- **Next:** the rest of Day 4.

## Setup (once)

1. **Node 24 or later.** On this Mac, `node@24` is installed by Homebrew but not linked, so plain `node` is still 23.10. Either run `brew link --overwrite node@24` (or `brew upgrade node`), or put `/opt/homebrew/opt/node@24/bin` first on your `PATH`. The scripts stop with a clear message if Node is too old.
2. **uv**, for Python 3.12. `uv sync` runs automatically.
3. `npm install` from the repo root.

## Running it

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API on 127.0.0.1:8000 and the app on http://127.0.0.1:5173. If the database is empty, it migrates and fills it with sample data. |
| `npm run seed` | Wipes `data/accountable.db` and puts the sample data back. **This deletes everything you entered.** |
| `npm test` | Runs pytest, then Vitest, then Playwright (with your installed Chrome), and stops at the first failure. |

- **Data** lives in `data/accountable.db`, which git ignores. Set `ACCOUNTABLE_DB` to use a different file. To start over, either run `npm run seed` or stop the app and delete the file.
- **Ports in use:** both ports are strict. If 8000 or 5173 is taken, `npm run dev` fails with "port already in use" and doesn't pick another port. Stop whatever holds it (`lsof -i :8000`, `lsof -i :5173`) and run it again.
- **Tests never touch your data.** Backend tests use temporary files. End-to-end tests use `data/e2e.db` on ports 8001 and 5174, and the reset route only exists when those tests turn it on.

## What's done

- **Phase 0, toolchain:** npm workspace, uv project, scripts in Node with no shell syntax, so they work on Windows too.
- **Phase 1, data:** SQLAlchemy Core tables, an Alembic migration that runs on start, `AUTOINCREMENT` ids, foreign keys on, the rules in `rules.py` (late deals, usual probabilities, stage changes, card positions with renumbering, the 90-day Won/Lost window, the funnel), and the seed (20 organizations, 60 contacts, 45 deals, 150 activities).
- **Phase 2, API:** CRUD for organizations, contacts, deals and activities, delete rules with an impact preview, deal moves, pipeline and dashboard endpoints, size and range limits, and clear `{detail}` errors.
- **Phase 3, frontend base:** the shell, routing, TanStack Query hooks, brand tokens and fonts, toasts, the side panel and confirm dialogs.
- **Phase 4:** searchable and sortable tables, forms with server errors shown on their fields, record pages with timelines, and delete with a preview of what goes with it.
- **Phase 5, pipeline:** dnd-kit board with mouse and keyboard moves (arrows move a card within a column and across columns), optimistic updates with rollback, and column totals.
- **Phase 6, dashboard:** stat tiles, revenue and deals won by month, the funnel, open pipeline by stage, follow-ups you can tick off, and recent activity. Late deals are marked on the pipeline and in the Deals table.
- **Phase 7, checks:** security pass (127.0.0.1 only, no CORS, reset route 404 without the flag, text never rendered as HTML, 4xx for bad input, path ids capped). Focus rings use outlines, focus goes back to the opener when a dialog closes, and muted text was darkened to pass AA.
- **Dark mode:** a toggle at the foot of the sidebar switches between light and dark. The choice is kept in the browser's local storage and set by a short script in `index.html` before the first paint. Every color is a token in `frontend/src/styles/tokens.css` (light on `:root`, dark under `data-theme="dark"`), and charts read the tokens as CSS variables, so nothing else holds a color. `contrast.test.ts` checks every text and surface pairing against AA in both modes, with the Cerulean and Raspberry column headers as the two named exceptions. In light mode, the chart line (`#06b386` on white) is under 3:1 as before, so that check runs in dark mode only. Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`; run `node e2e/screenshots.mjs` with the app running to retake them.

## By eye (criterion 8)

Checked in Chrome at 1440 and 1024 px: the dashboard, pipeline (drag and keyboard), all three tables, every record page, the side panel with errors, and the delete dialog. Each was compared with the spec and mockups. The console stayed empty apart from React DevTools info messages. Fixes made along the way: the Deals table no longer overflows (truncated long names), the sidebar stays put, dates show the year only when it's far away, and intro-style activities are no longer linked to existing customers in the seed.

## Look check against the mockups

The dashboard was compared with `a-ledger-dashboard.png` and the pipeline with `b-briefing-pipeline.png`, at 1440 px. What changed:

- Deal names no longer start with the organization ("Meridian — Campus analytics pilot" is now "Campus analytics pilot"), because each card and list already shows the organization below the name.
- Dashboard follow-ups and recent activity name the company too ("Rachel Kim, Arcadia Software, Data platform migration"), as the mockup does. The API now returns `organization_id` and `organization_name` on activities: from the deal if there is one, else from the contact.
- Long pipeline columns end in a rounded strip and no longer cut straight off at the bottom of the window.
- The Pipeline icon in the sidebar is the kanban icon, as in the mockup.

Kept as they are, because the spec's text wins over the screenshots: the dashboard lists every open follow-up (R44) and 10 recent activities (R43), where the mockup shows 6 of each, and the pipeline totals sit to the right of the heading in A's shell, not in B's dark band.

## Review (Deploy stage)

`docs/REVIEW.md` review of `mvp` against `main`: separate passes for backend bugs, frontend bugs, security, and spec and plan. Five Important findings, all fixed, each with a test:

1. **A restart could wipe data.** The app reseeded, which empties every table, whenever there were no organizations, even with deals left. It now seeds only when every table is empty.
2. **DNS rebinding.** The API answered requests addressed to any hostname, so a website could point its name at 127.0.0.1 and read or change data. It now answers only `127.0.0.1` and `localhost` (anything else gets a 400).
3. **The contact form hid the contact's organization** when opened before the organization list had loaded, while still saving it. The form now waits for the list.
4. **Moving a contact to another organization locked their deals** at the old one ("That contact doesn't work at the chosen organization" on every save). Those deals now lose them as main contact and stay editable.
5. **Some duplicate organization names gave a 500.** Names are now compared with full Unicode case folding, and a clash caught by the database is a 409 too.

Nits left for later: a probability typed before changing the stage is overwritten (R25); a deal added straight into Won with a future close date is left out of the dashboard; a deleted deal's name shows twice in recent activity; a huge id in an activity filter gives a 500.

## Open question for you

- **Brand contrast:** white text on the Cerulean (3.96:1) and Raspberry (3.62:1) column headers is below WCAG AA (4.5:1). The spec asks for brand colors as given, so I left them. Darker shades, or bold text at a larger size, would fix it.

## Later

- Generated activity text is still somewhat generic. Fine for a demo.
- Pages are fetched whole, which is fine at about 60 rows per table. Add paging if the data grows a lot.
