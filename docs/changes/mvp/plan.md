# Plan: building the Accountable MVP

This plan builds what `docs/spec.md` describes, on the stack in `docs/TECH_STACK.md`. Requirement numbers (R1 to R48) and concerns refer to the spec (the concerns are now its numbered Decisions), and success criteria (1 to 8) refer to `intent.md` in this folder. Another engineer should be able to build the MVP from this file and the spec alone.

## Files that change

Everything is new except `docs/STATUS.md` and `.gitignore`. `README.md` is not touched.

### Repo root

| File | Purpose |
|---|---|
| `package.json` | npm workspace root (`frontend`), `"engines": { "node": ">=24" }`, the scripts `dev`, `seed` and `test`, and dev tools: `concurrently`, `@playwright/test` |
| `scripts/dev.mjs`, `scripts/test.mjs`, `scripts/data.mjs` | Small Node scripts behind the npm commands, so they behave the same on Mac, Linux and Windows and are easy to extend on later days |
| `package-lock.json` | Locked npm versions |
| `pyproject.toml`, `uv.lock` | Python 3.12 project: FastAPI, uvicorn, SQLAlchemy, Alembic, Pydantic; dev: pytest, httpx |
| `.python-version` | `3.12`, so uv picks the right Python |
| `.gitignore` | Add `data/` (the database files) |
| `docs/STATUS.md` | How to install and run, and what's done |

Root scripts. Each npm script calls one Node script, which runs the commands with `child_process.spawn` and no shell, so there is no shell syntax to break on Windows:

- `npm run dev` → `node scripts/dev.mjs`: checks Node is 24 or later and uv is installed, with a plain message if not; runs `uv sync`; then starts, through `concurrently`, the API (`uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload`) and Vite (`npm run dev -w frontend`, port 5173, `strictPort`), and prints the address to open.
- `npm run seed` → `node scripts/data.mjs seed`: runs `uv run python -m backend.seed`, which brings the database up to date and replaces its data with the sample data.
- `npm test` → `node scripts/test.mjs`: runs pytest, then Vitest, then Playwright, stops at the first failure and exits non-zero.

### `backend/` (a Python package, run as `backend.*` from the repo root)

| File | Purpose |
|---|---|
| `__init__.py` | Marks the package |
| `main.py` | FastAPI app, lifespan that runs the migrations and seeds the database if it's new, routers under `/api`, error handler that returns `{ "detail": ... }`, request size limit, no CORS |
| `config.py` | Database path from `ACCOUNTABLE_DB`, default `data/accountable.db`; `today()` and `now()` in one place so tests can fix the date |
| `db.py` | SQLAlchemy Core engine, `MetaData` and the four tables (spec, Data model), `PRAGMA foreign_keys=ON` on every connection, `migrate()` that runs Alembic to the latest version |
| `alembic.ini`, `migrations/env.py`, `migrations/versions/0001_first_tables.py` | Alembic migrations. The first one creates the four tables with `AUTOINCREMENT` ids. Every later change to the tables is a new migration, never an edit to an old one |
| `rules.py` | Stage list and usual probabilities (R24), late rule, stage-change rules (R25 to R27), card positions between neighbours and renumbering (R30), delete impact (R14, R19, R23) |
| `schemas.py` | Pydantic models for every request and response, with the field checks in R11, R15, R20, R34 and maximum lengths on every text field (names 200 characters, emails 254, phones 50, websites 2,000, notes and descriptions 10,000), values up to $1,000,000,000 |
| `queries.py` | Shared select statements: list rows with counts and totals, timelines |
| `dashboard.py` | Every dashboard figure (R38 to R45), the funnel (concern 5) |
| `seed.py` | Fixed, realistic B2B software sample data with dates relative to `today()` (R46 to R48); `python -m backend.seed` wipes and reseeds |
| `routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | The API in the spec's table |
| `tests/conftest.py` | A fresh database file per test in a temp folder, a fixed `today()` (Wednesday 9 December 2026), a FastAPI `TestClient`, and a small known data set |
| `tests/test_*.py` | See Proof |

### `frontend/` (Vite, React, TypeScript)

| File | Purpose |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Vite app; dev server proxies `/api` to `http://127.0.0.1:${API_PORT or 8000}`; Vitest set up with jsdom and Testing Library |
| `src/main.tsx`, `src/App.tsx` | Fonts imported from Fontsource (concern 1), TanStack Query provider, React Router routes |
| `src/styles/tokens.css` | Brand colors, darkened text versions, stage colors (concern 2), fonts, radii, shadows |
| `src/styles/app.css` | Layout and components, plain CSS with the tokens |
| `src/api/client.ts`, `src/api/types.ts`, `src/api/hooks.ts` | `fetch` wrapper that turns `{ detail }` into an error message; typed query and mutation hooks per resource |
| `src/lib/format.ts` | `money`, `moneyShort`, dates, "Yesterday, 14:20" (concern 10) |
| `src/lib/stages.ts` | Stage names, order, colors and usual probabilities, matching the backend |
| `src/lib/deals.ts` | Late rule, expected revenue |
| `src/lib/board.ts` | Moving a card in the board's cached data and recomputing column and board totals, for the optimistic update (R31) |
| `src/components/` | `Shell` (sidebar), `PageHeader`, `DataTable` (TanStack Table: search, sort, row actions), `SidePanel` (forms), `ConfirmDialog`, `StageLabel`, `StatusLabel`, `Timeline`, `EmptyState` |
| `src/forms/` | `OrganizationForm`, `ContactForm`, `DealForm`, `ActivityForm` (React Hook Form with Zod) |
| `src/pages/` | `Dashboard`, `Organizations`, `OrganizationPage`, `Contacts`, `ContactPage`, `Deals`, `DealPage`, `Pipeline` |
| `src/**/*.test.ts(x)` | See Proof |

Extra frontend libraries on top of the spec's table: `@radix-ui/react-dialog` for the side panel and confirm dialog (focus trapping, Escape, accessible names), `@testing-library/react`, `@testing-library/user-event`, `jsdom`.

### `e2e/`

| File | Purpose |
|---|---|
| `playwright.config.ts` | Installed Chrome (`channel: "chrome"`), one worker, `webServer` that starts the backend on port 8001 with `ACCOUNTABLE_DB=data/e2e.db` (reseeded at start) and Vite on port 5174 pointing at it, so `npm test` needs nothing running and never touches `data/accountable.db` |
| `fixtures.ts` | A `page` fixture that fails the test on any console error or warning, and a `reseed` helper that calls the backend's test-only reset |
| `*.spec.ts` | See Proof |

The test-only reset is `POST /api/test/reset`, mounted only when `ACCOUNTABLE_TEST_RESET=1` is set, which only the e2e web server does.

## Order of work

Each phase ends with its tests passing and `npm test` green. Don't start a phase until the one before is done.

### Phase 0: toolchain and skeleton

1. Check Node is 24 or later (see Risks) and uv is installed.
2. `pyproject.toml`, `.python-version`, `uv sync`. `backend/main.py` with `GET /api/health`.
3. Vite React TypeScript app in `frontend/`, the `/api` proxy, a page that shows the health result.
4. Root `package.json` with the workspace, and `scripts/dev.mjs`, `scripts/test.mjs` and `scripts/data.mjs` behind the three commands. `npm run dev` starts both and the page loads.
5. pytest, Vitest and Playwright each with one trivial test. `npm test` runs all three and fails if one fails.
6. `.gitignore` gets `data/`. `docs/STATUS.md` gets the install and run steps (concern 9).

### Phase 1: database, rules and sample data

1. `config.py`, `db.py`: the four tables with their foreign keys (contacts → organizations `RESTRICT`; deals → organizations and contacts `SET NULL`; activities → contacts and deals `SET NULL`).
2. Alembic set up in `backend/migrations/`, and `0001_first_tables.py` creating the four tables with `AUTOINCREMENT` ids, so a deleted record's id is never given to a new one. `migrate()` brings any database file up to the latest version. `create_all` is never used outside tests that compare the migration with the tables.
3. `rules.py`: usual probabilities, the late rule, position between neighbours and renumbering, stage-change logic as plain functions.
4. `seed.py`: hand-written lists of about 20 organizations in at least 6 industries, 60 contacts, 45 deals and 150 activities, each with a day offset from `today()`. Stage-change activities for deals past New. Positions in each column.
5. Lifespan in `main.py`: run `migrate()`, then seed when the database has no data yet.
6. Tests: `test_rules.py`, `test_seed.py`, `test_migrations.py`, `test_ids.py`.

### Phase 2: the API

1. `schemas.py` and the organizations, contacts and deals routers: list, read, add, edit, delete, and `delete-impact`.
2. Delete rules: 409 for an organization with contacts; `SET NULL` for the rest (R14, R19, R23).
3. Deals: stage changes through `PUT` follow R25 to R27; `POST /deals/{id}/move` with neighbours.
4. Activities: log, edit, delete, done; stage changes refuse edits and deletes; an activity logged on a deal also gets the deal's main contact (R35).
5. `GET /pipeline` with the 90-day rule for Won and Lost (concern 4), and `GET /dashboard`.
6. Tests: `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py`, `test_activities.py`, `test_pipeline.py`, `test_dashboard.py`, `test_limits.py`, `test_persistence.py`.

### Phase 3: frontend foundation

1. `tokens.css` and `app.css` from the brand and the chosen look (spec, Chosen look and Screens). Fonts from Fontsource.
2. `Shell` with the white sidebar and the five sections, routes for every page.
3. `api/` client and hooks, `lib/format.ts`, `lib/stages.ts`, `lib/deals.ts`.
4. Shared components: `PageHeader`, `DataTable`, `SidePanel`, `ConfirmDialog`, labels, `EmptyState`.
5. Tests: `format.test.ts`, `deals.test.ts`, `DataTable.test.tsx`.

### Phase 4: tables, forms and record pages

1. Organizations: table (R12), form (R11), page (R13), delete (R14).
2. Contacts: table (R16), status filter with counts (R17), form (R15), page with timeline (R18), delete (R19).
3. Deals: table with late marking (R21), form with contacts filtered by organization (R20), page with timeline (R22), delete (R23).
4. Activities: `Timeline` and `ActivityForm` on contact and deal pages, edit, delete, done (R34 to R37).
5. Tests: `ContactsFilter.test.tsx`, `DealForm.test.tsx`; e2e `tables.spec.ts`, `activities.spec.ts`.

### Phase 5: the pipeline

1. Board from `GET /pipeline`: column headers filled with the stage color, cards as in the spec, board totals and late count.
2. dnd-kit with pointer and keyboard sensors (R33), `SortableContext` per column, drop onto any position and onto empty columns.
3. On drop: update the cached board with `lib/board.ts` at once, call `move`, roll back and show the message if it fails (R31).
4. "Add deal" in each open column opens the form with that stage (R32). Won and Lost show the older count and link (R28).
5. Tests: `board.test.ts`; e2e `pipeline.spec.ts`.

### Phase 6: the dashboard

1. The four tiles, line chart, bar chart, funnel, open pipeline by stage, follow-ups with Done, recent activity, from `GET /dashboard` (R38 to R45), laid out like mockup A.
2. Recharts with JetBrains Mono axis labels, short money labels and exact tooltips.
3. Tests: `dashboard.test.ts` for the chart data mapping; e2e `dashboard.spec.ts`.

### Phase 7: finish and check by eye

1. Empty states, focus rings, contrast check, keyboard paths through forms and dialogs.
2. Security pass: the API listens on 127.0.0.1 only; no CORS headers, so other websites can't call it; the test-reset route answers 404 unless `ACCOUNTABLE_TEST_RESET=1`; text is always rendered as text, never as HTML; oversized and malformed requests get a clear 4xx. Tests: `test_security.py`, with `test_limits.py` from Phase 2 rerun.
3. Full `npm test` green from a clean clone (`npm install`, then `npm test`).
4. Use the app end to end in Chrome as a salesperson would, every section and action, with Playwright screenshots of each screen compared with the spec and mockups, and an empty console (criterion 8). Fix what's found.
5. `docs/STATUS.md`: what's done, how to run, how to reset.

## Risks

| Risk | What could go wrong | What we do |
|---|---|---|
| **Node version** | This machine has Node 23.10. The stack asks for Node 24 or later, and Node 23 is out of support. | Install Node 24 or 26 before Phase 0, for example with `nvm install 24`. The root `package.json` sets `"engines": { "node": ">=24" }`. |
| **Drag and drop is the riskiest step** | dnd-kit sorting across columns, dropping into an empty column, and keeping the totals right while the server catches up. Playwright drags can be flaky with pointer sensors. | Keep the move logic in `lib/board.ts` and `rules.py`, where it's unit-tested. In e2e, drag with stepped mouse moves, and also test the keyboard route, which is deterministic. |
| **Card positions** | Fractional positions run out of precision after many moves in one place. | The backend renumbers a column (1000, 2000, ...) when the gap between neighbours falls under a small threshold. Tested. |
| **Dates and "today"** | Late deals, overdue follow-ups, the 12-month charts and the seed all depend on today's date, so tests could pass today and fail tomorrow. Timezones can move a date by a day. | One `today()` in `config.py`, fixed in backend tests. Dates are stored as plain dates, times as local times without zones. The e2e tests only check relative facts, such as "a late deal is marked". |
| **Database changes on later days** | Week 2 adds products, quotes, invoices and accounting tables. Without migrations an existing `accountable.db` never gets them, and the app breaks on real data or the data has to be wiped. | Alembic from the first table. The app migrates on start. `test_migrations.py` checks that the migrations build exactly the tables in `db.py`, and that they run on an empty file and on one already up to date. |
| **Reused ids** | SQLite gives a deleted record's id to the next new one, so a bookmarked `/deals/12`, or an unlinked activity, points at a different record. | `AUTOINCREMENT` on every table, tested in `test_ids.py`. |
| **Bad or oversized input** | Huge text, enormous numbers or broken JSON slow the app or store junk, and matter more once it's online on Day 5. | Maximum lengths and ranges in `schemas.py`, a request size limit, clear 4xx messages. Tested in `test_limits.py`. |
| **SQLite foreign keys** | SQLite ignores foreign keys unless told, so the delete rules would silently fail. | `PRAGMA foreign_keys=ON` on every connection, and the delete-rule tests check the database itself. |
| **Tests touching real data** | A test run wiping the salesperson's data. | Backend tests use temp files; e2e uses `data/e2e.db` and ports 8001 and 5174; the reset route only exists when the e2e server turns it on. |
| **Ports in use** | Something else on 8000 or 5173 makes `npm run dev` fail in a confusing way. | `strictPort` and a clear message in `STATUS.md`. |
| **Windows** | Shell syntax in npm scripts breaks on Windows. | No `&&`, `export` or `rm` in scripts; env vars are set in Playwright's config and Python reads defaults. |
| **Charts in tests** | Recharts draws nothing in jsdom because it has no size. | Unit-test the data mapping, and check the charts in e2e and by eye. |
| **Scope creep** | Adding things the intent rules out. | Anything in the intent's "Not in the MVP" list is not built. New ideas go in `docs/STATUS.md` as "Later". |

### Decided against

- **An ORM.** The stack says SQLAlchemy Core with no raw SQL.
- **`create_all` instead of migrations.** Simpler today, but it can't change an existing database, so it was dropped for Alembic (see Risks).
- **Tailwind or a component kit.** Plain CSS with brand tokens is enough for eight screens, and it keeps the look exact. Radix covers the hard accessibility parts.
- **Server-side search and sorting.** About 60 rows per table fit easily in the browser. The API returns whole lists, and TanStack Table searches and sorts them.
- **Global state libraries.** TanStack Query holds server data, and React state holds the rest.
- **Showing every Won and Lost deal on the board.** Agreed in concern 4.

## Proof

`npm test` runs everything below. A phase is done when its tests pass.

### Backend unit tests (pytest, `backend/tests/`)

| File | Checks |
|---|---|
| `test_migrations.py` | Migrations run on an empty file and on an up-to-date one without error; the migrated database matches the tables in `db.py` column for column; running them twice changes nothing |
| `test_ids.py` | Delete the newest organization, contact, deal and activity, add new ones, and none gets an old id |
| `test_limits.py` | Text over each maximum is refused with a message naming the field; values out of range refused; a request over the size limit refused; malformed JSON gets 422, not 500 |
| `test_security.py` | No CORS headers on any route; the test-reset route answers 404 without `ACCOUNTABLE_TEST_RESET=1`; every route answers 4xx, never 500, to unknown ids |
| `test_persistence.py` | A change made through the API is read back by a fresh app on the same file; `python -m backend.seed` in a subprocess brings back the sample data |
| `test_rules.py` | Usual probabilities (R24); late rule; position between two neighbours, at the top, at the bottom and in an empty column; renumbering when the gap is too small |
| `test_seed.py` | Counts close to 20, 60, 45 and 150; at least 6 industries; every status and stage present; Won and Lost in each of the past 12 months; open deals due in the next 3 months; at least 4 late deals; at least 5 overdue follow-ups and 5 due in the next 14 days; same data on two runs (R46 to R48) |
| `test_organizations.py` | Add, read, list with counts, edit, delete; name required and unique ignoring case; delete with contacts answers 409 and changes nothing; delete without contacts keeps its deals with no organization (R11 to R14) |
| `test_contacts.py` | Add, list, filter by status, edit, delete; organization required; delete keeps deals with no main contact and activities with no contact (R15 to R19) |
| `test_deals.py` | Add, list, edit, delete; value and close date checks; stage change through the form takes the usual probability unless the probability changed too; Won and Lost set today's close date; leaving Won keeps the date; a stage change adds one `stage_change` entry; delete keeps activities with no deal (R20 to R27) |
| `test_move.py` | Move between columns and within a column; position kept; probability and close date rules apply; moving onto the same place changes nothing |
| `test_activities.py` | Log, edit, delete, mark done; description required; stage changes refuse edit and delete; logging on a deal also links its main contact; timelines newest first (R34 to R37) |
| `test_pipeline.py` | Columns in order with totals and expected revenue; Won and Lost only show the last 90 days with the older count (R28, R31) |
| `test_dashboard.py` | On a small known data set: tiles, 12 monthly points ending with the current month, win rate, funnel counts and values (concern 5), open pipeline by stage, 10 newest activities, follow-ups split into overdue and the next 14 days, unlinked activities still shown (R38 to R45) |

### Frontend unit tests (Vitest, `frontend/src/`)

| File | Checks |
|---|---|
| `lib/format.test.ts` | `$48,500`, `$1.2M`, `$120k`, dates, "Today, 10:42" and "Yesterday, 14:20" |
| `lib/deals.test.ts` | Late rule for open and closed deals; expected revenue |
| `lib/board.test.ts` | Moving a card updates both columns' totals, expected revenue, the board's totals and the order; moving within a column keeps the totals |
| `components/DataTable.test.tsx` | Search ignores case and matches any column; clicking a heading sorts, clicking again reverses |
| `pages/ContactsFilter.test.tsx` | Status filter and search together; counts per status |
| `forms/DealForm.test.tsx` | Required fields; only the chosen organization's contacts offered; stage picked from the column is preselected |
| `pages/dashboard.test.ts` | API figures map to the chart series and labels correctly |

### End-to-end tests (Playwright with installed Chrome, `e2e/`)

Every test uses the fixture that fails on a console error or warning.

| File | Checks |
|---|---|
| `dashboard.spec.ts` | Opening `/` lands on the dashboard with sample data, both charts and the funnel showing (criterion 1); winning a deal on the board raises "Won this month"; a new follow-up appears and leaves when marked done (criterion 6) |
| `tables.spec.ts` | For organizations, contacts and deals: add, search, sort, edit, delete with confirm, and the change survives a reload (criterion 2); deleting an organization with contacts is refused with the right message; contacts filter by status; each record page shows its links (criterion 3) |
| `pipeline.spec.ts` | Drag a card to another column: stage and probability change, totals update before the reply, the Deals table shows both, and a reload keeps it; drag within a column and reload keeps the order; keyboard move works; add a deal in a column; late cards marked (criterion 4) |
| `activities.spec.ts` | Log a call with a follow-up on a contact and on a deal; it appears newest first in both timelines; a stage change appears in the deal's timeline; edit and delete an activity (criterion 5) |
| `persistence.spec.ts` | A change made in the browser is still there after a reload and in a new browser context (criterion 2) |

Two checks that Playwright can't do cleanly, because its web server can't be restarted mid-run, are done in pytest instead. `test_persistence.py` writes through the API, then builds a fresh app on the same database file and reads the change back, which is what an app restart does. It also runs `python -m backend.seed` in a subprocess and checks that the sample data is back.

### By eye (criterion 8)

Not automated, and required before the MVP is called done: use every section and action in Chrome as a salesperson would, compare each screen with the spec and the mockups, and confirm the console is empty. Note the result in `docs/STATUS.md`.
