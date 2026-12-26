# Plan: the Accountable MVP

This is how we build what `docs/spec.md` describes. The spec says what each thing does, and this plan says which files hold it, in what order to build it, what could go wrong and how we prove it works. Numbers such as "spec 2.7" point to the spec's sections. Traceability, at the end, lists every requirement in the spec with the phase that delivers it. Nothing has been built yet, so almost every file is new.

## Files that change

### Root

| File | Purpose |
|---|---|
| `package.json` | The npm scripts in spec 1.6, with `frontend` as a workspace. Playwright Test and `@axe-core/playwright` (accessibility checks) are dev dependencies here. |
| `package-lock.json`, `uv.lock` | Exact versions, committed. |
| `pyproject.toml` | Python packages and pytest settings. `requires-python` is 3.12 only. uv treats it as a plain project, not a package to build. |
| `.python-version` | 3.12, so uv doesn't pick a newer Python already on the computer. |
| `docs/STATUS.md` | Updated after every phase. How to install Node and uv goes in during phase 1, because the start-up error points there. Each command, and where the database file lives, goes in with the phase that adds it. |
| `docs/plan.md` | Each phase is marked done as it's finished. |

`README.md`, `docs/intent.md`, `docs/spec.md` and `docs/TECH_STACK.md` stay as they are. `.gitignore` already covers the database, `node_modules`, `.venv` and test output.

### `scripts/` (Node built-ins only)

| File | Purpose |
|---|---|
| `setup.mjs` | Checks for Node 24 or later and uv, installs what's missing, and finds the virtual environment's Python on each system. The other three scripts use it. |
| `dev.mjs` | Checks the ports, starts both servers, waits until both answer, prints the address, and stops both on Ctrl+C. |
| `data.mjs` | Runs the seed and empty commands, passing the keyboard through for the "yes". |
| `test.mjs` | Runs Vitest, pytest and Playwright in turn. It runs all three even if one fails, then fails if any did. |

### `backend/`

Spec 2.1 explains the grouping: `core/` is what any part of the app needs, and `crm/` is everything about sales.

| File | Purpose |
|---|---|
| `alembic.ini` | Alembic's setup. |
| `accountable/main.py` | Builds the app from each area's routes, plus `GET /api/health`. On start it runs the migrations, or creates a new database with the sample data. It only answers requests sent to `localhost` or `127.0.0.1`, so a web page can't reach it by DNS rebinding (making the browser treat the page's own address as this computer). |
| `accountable/cli.py` | Seed and empty, with their counts and their question. |
| `accountable/testing.py` | The reset address, only loaded for tests. |
| `accountable/migrations/` | One history for the whole database, starting with `0001_initial.py`. |
| **`accountable/core/`** | |
| `settings.py` | Database path, ports and the test switch, from environment variables. The test switch needs a database path other than `data/accountable.db`, however it's written. |
| `clock.py` | `now()` and `today()`, in one place so tests can fix the date. |
| `db.py` | The engine, SQLite's settings, running migrations, and building a new database safely. It's handed the function that fills a new database, so it never imports the sample data. |
| `errors.py` | The errors a rule can raise, and turning every error into the one shape the forms read. |
| **`accountable/crm/`** | |
| `tables.py` | The four tables. |
| `schemas.py` | Pydantic models for what goes in and out, with plain-English messages. |
| `stages.py` | The stages in order, their usual probabilities, and which are open. |
| `organizations.py`, `contacts.py`, `deals.py`, `activities.py` | What can be done with each record: list, add, edit and delete, with its rules. `deals.py` has the stage rules (spec 1.2), the link rules for deals (1.3) and moving cards. `activities.py` also writes the automatic entries. |
| `routes.py` | The CRM's API addresses, a few lines each. Every change opens one transaction, calls a function above, and commits before it replies, so the refetch that follows always sees it. |
| `sample_data.py` | The normal and large sample sets (spec 1.7). |
| **`tests/`** | `conftest.py`, which gives every test a database of its own, and the test files listed in Proof. |

### `frontend/`

| File | Purpose |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `components.json`, `index.html`, `public/favicon.svg` | Setup. Vite listens on 127.0.0.1 and passes `/api` to the backend, keeping the name the request was sent to, so the backend's own check of it applies. |
| `src/main.tsx`, `src/app/` | `App.tsx`, `routes.tsx`, `Shell.tsx` (the rail), `NotFound.tsx`, `ErrorState.tsx`. |
| `src/testSetup.ts` | What the component tests need and jsdom doesn't have. |
| `src/styles/index.css` | Tailwind, the three fonts, and every colour, tint and radius in spec 2.5 as tokens. `contrast.test.ts` sits beside it. |
| `src/components/ui/` | shadcn/ui components, Radix version, restyled with our tokens. |
| `src/components/` | General building blocks: `DataTable`, `RecordDialog`, `DeleteDialog`, `RecordPicker`, `DateField`, `PageHeader`, and `RecordActions`, whose `RecordPage` keeps a record page's dialog open when the record is deleted elsewhere. |
| `src/lib/` | General helpers: `api.ts` (calls the backend and reads its errors), `dates.ts`, `format.ts`, `search.ts` (with `folded`, which compares text the way Python's casefold does), `focus.ts` (where the focus goes when a dialog closes), and `utils.ts`, which shadcn/ui needs. For tests: `testLanguage.ts` sets the computer's language to Turkish, and `sameNames.json` holds names that count as the same, which the frontend's and the backend's tests both check. |
| **`src/crm/`** | |
| `types.ts`, `queries.ts` | The four records, and loading, saving and refetching them. |
| `logic/` | Pure functions, each with a `*.test.ts` beside it: `stages.ts` (order, usual probabilities, open and late), `metrics.ts`, `funnel.ts`, `followUps.ts`, `timelines.ts`, `board.ts`, `schemas.ts` (form rules), `messages.ts`, `records.ts` (putting the lists together, names and order) and `rows.ts` (each table's rows). Also `changes.ts`, which keeps an edit to the fields that changed, and `testData.ts`, short ways to make records for the unit tests. |
| `components/` | Used by more than one page: `StageBadge`, `StatusBadge`, `LateBadge`, `Timeline`, `LogActivity`, `ActivityForm`, `DealForm`. |
| `pages/dashboard/` | One file per panel. |
| `pages/organizations/`, `pages/contacts/`, `pages/deals/` | A table and a record page each, with `OrganizationForm`, `ContactForm` and the deal page's `StageBar`. |
| `pages/pipeline/` | `PipelinePage`, `Column`, `DealCard`, `ProbabilityRing`, `keyboard.ts`. |

### `e2e/`

`playwright.config.ts`, `ports.ts` (the test ports, for the config and the tests), `fixtures.ts` (resets the data, and fails a test on any console error or warning), `helpers.ts` (dragging, filling in forms), `tsconfig.json`, and the test files listed in Proof.

## Order of work

There are eight phases. Each one ends with the app working, its tests passing, and `docs/STATUS.md` and this plan updated. Each is a good point to commit, and the commits are left to the project owner.

Shared files and tests start in the phase that first needs them, and grow in later ones.

Every phase that adds a screen also gives it:
- **Empty-state messages** that say what to do next (spec 2.5).
- **The page header** with its main action (spec 2.6).
- **Failed saves:** a change that can't be saved goes back to how it was, with a message (spec 1.8).
- **Keyboard and contrast:** labelled fields, visible focus and AA contrast (spec 1.8).
- **Size:** it works in a 1280 × 720 window (spec 1.8).

### Phase 1: One command starts an empty app

**Status:** done

This comes first because starting on Windows, Mac and Linux is hard to fix later, and everything else is tested through it.

1. Root `package.json`, `pyproject.toml`, and the four scripts. `seed` and `empty` arrive in phase 3.
2. A backend with only `GET /api/health`, and a Vite app with the rail, empty pages for every address in spec 1.5, and the Not found page. Use the folders in spec 2.1, making each one when something goes in it.
3. The brand (spec 2.5): fonts, colours, type and radius tokens, and the shadcn/ui components. This includes the badge text shades and the darker fills behind small white text, with a test of every pair's contrast.
4. All three test runners working, with one real test each, run by `npm test`.
5. `docs/STATUS.md` says how to install Node and uv on Windows, Mac and Linux, because the message about a missing one points there.

How the scripts work:
- **Installing:** `setup.mjs` saves a fingerprint of each lock file after installing. It installs again only when a lock file has changed, so a normal start never touches the network.
- **Starting the servers:** they run directly as Node and as the virtual environment's Python, not through `npm` or `uv run`. On Windows those add a layer in between that can leave a server running after Ctrl+C.
- **Local only:** both servers listen on 127.0.0.1, so other computers on the network can't reach them.
- **Type checking:** the Vitest step runs the TypeScript check first. There's no separate linter in the MVP.

**Done when:** on a copy with no `node_modules` or `.venv`, `npm run dev` installs everything and prints the address. Ctrl+C frees both ports, and a second start works with the network off.

### Phase 2: Database, rules and API

**Status:** done

1. The four tables and the first migration (spec 2.3).
2. The rules, in the `crm/` file for each record, then the routes in spec 2.4. Write the tests with each rule.

Details the spec leaves to the build:
- **Edits:** a PATCH changes only the fields it's sent. Sending a link as blank is an error if it has a value now, and fine if it's already blank.
- **Stage and probability together:** if a PATCH changes the stage and also sends a probability, the sent one is kept for an open stage. Won and Lost are always 100% and 0%, and their close date is always today, whatever was sent.
- **`index` in a move:** the card's place in the column counted without the card itself, starting at 0. An index past the end means last.
- **Move and edit replies:** a deal's reply includes who became a customer, if anyone, so the message can name them.
- **Errors:** 422 returns `{"errors": {"field": "message"}}`. A duplicate name, a missing link and a contact from another organization are all 422 on their field. 409 is only for automatic entries.
- **Names:** trimmed, and compared in Python as well as by the database, because SQLite's own comparison ignores case only for unaccented letters. "École" and "ÉCOLE" would otherwise both be allowed.
- **Websites:** `https://` is added on saving when it's missing, so `harborlogistics.example` is accepted. After that, only `http` and `https` addresses are allowed, since they become links.
- **Defaults:** a new contact with no status is a lead. A new deal with no close date gets 30 days from today, or today if it's added at Won or Lost.
- **Missing records:** any address with an id that doesn't exist returns 404.

**Done when:** every backend test for rules, moves, links, deletes, validation and migrations passes.

### Phase 3: Sample data, seed and empty

**Status:** done

1. The normal sample set, then the large one, from the same code. They follow spec 1.7 and the sample business in the spec's "Other decisions": commercial solar, battery storage, LED lighting and EV charging, with deals from about $8,000 to $350,000.
2. A new database gets the sample data on its first start.
3. `npm run seed`, `npm run seed -- --large` and `npm run empty`. They apply any migrations not yet applied before counting rows, so they work on an older database too.
4. `POST /api/test/reset`, which takes `sample`, `large` or `empty`. The app refuses to start with the test switch on unless a separate database path is set, so a test can never wipe real data.

A new database is built in a temporary file, `data/accountable.new.db`, and renamed once it's complete. If the first start is interrupted, the next one begins again and doesn't find a half-filled database that it takes for an emptied one. For the same reason, answering anything but "yes" to seed or empty when there's no database yet must not create the file.

**Done when:** the sample data passes every rule in spec 1.7 on several different dates, and seed and empty work while the app is running.

### Phase 4: Tables, forms and deleting

**Status:** done

1. `lib/api.ts` and `crm/queries.ts`: load the four lists once, and refetch the affected ones after each change.
2. The figures the tables show, with their tests first:
   - `metrics.ts` starts here with open pipeline and expected revenue. Phases 5 and 6 use them too.
   - `timelines.ts` is written here in full, because a contact's last activity is the newest entry on their timeline.
3. `DataTable`, then the three tables with search, sort, paging and the status filter (spec 2.8).
4. The add and edit dialogs (spec 2.11), with the same rules checked in the browser before sending, including duplicate organization names. The industry field suggests industries already in use.
5. The delete dialog with real counts (spec 1.3).
6. What shows when the backend can't be reached or a save fails. Later phases use the same code.

Details the spec leaves to the build:
- **Default close date:** the new deal form starts at 30 days from today. Choosing Won or Lost changes it to today, unless the date was already set by hand.
- **Failed saves:** a form stays open with what was typed, and says it wasn't saved. A failed delete leaves the record where it was. A failed checkbox goes back to how it was.
- **Expected revenue** is added up exactly and rounded once, when shown, so totals agree between the tables, the record pages, the board and the dashboard.

Which lists are refetched:

| Change | Lists refetched |
|---|---|
| Add or edit an organization, contact or activity | Its own |
| Delete an activity | Activities |
| Add, edit or move a deal | Deals, contacts, activities |
| Delete an organization | Organizations, contacts, deals |
| Delete a contact | Contacts, deals, activities |
| Delete a deal | Deals, activities |

**Done when:** organizations, contacts and deals can each be added, found, sorted, paged, edited and deleted, and the changes are there after a reload and a restart.

### Phase 5: Record pages, activities and timelines

**Status:** done

1. The three record pages with their linked records (spec 2.9). Revenue won joins `metrics.ts` for the organization page.
2. The timelines on those pages, from phase 4's `timelines.ts`.
3. Log activity, editing and deleting an activity, and the follow-up checkbox. Deleting an activity asks first, like every other delete (spec 1.3).
4. The deal page's stage bar, and the message that names what changed.
5. Deleting from a record's page goes back to its table. The address of a record that doesn't exist, or was just deleted, shows the Not found page.

If the user leaves "when it happened" at its default, the form doesn't send a time and the backend uses its own clock. A date field only goes down to the minute, so sending it would put a new note below a stage change made a few seconds earlier.

**Done when:** all three timelines follow spec 1.4, and automatic entries can't be changed from the screen or the API.

### Phase 6: Pipeline board

**Status:** done

This is the riskiest phase, so check the two hardest parts before polishing: dragging smoothly with the large data set, and moving a card by keyboard.

1. Columns, cards and headers to match the chosen mockup (spec 2.10).
2. Dragging with a mouse, between columns and within one. `board.ts` works out the new order and figures as a pure function.
3. Saving: show the move at once, then save. Moves are saved one at a time, in order.
4. Moving by keyboard: Space picks up and drops, the arrows move, Escape cancels, and Enter opens the deal.
5. "Add deal" in each column header.

**Done when:** a card dropped anywhere stays there after a reload, the figures change as it lands, a failed save puts it back with a message, and dragging is smooth with 500 deals.

### Phase 7: Dashboard

**Status:** done

It comes after the other screens so that every figure on it can be checked against a screen that already works.

1. The rest of `metrics.ts` (months and win rate), then `funnel.ts` and `followUps.ts`, tested against hand-worked data.
2. The header, the flow band, revenue won, follow-ups, deals won and lost, open pipeline and recent activity (spec 2.7).
3. Compare it with the mockup side by side at 1440 × 900, and fix the differences.

**"The last 12 months"** means this month and the 11 before it, everywhere: both charts, the win rate and the flow band.

**Done when:** every figure matches the data, a deal marked won and a new follow-up show straight away, and the follow-ups panel is above the fold.

### Phase 8: Speed, polish and the run-through

**Status:** done, except for the project owner's own try-out

1. The speed tests with the large data set, fixing anything over budget.
2. The offline test, and the keyboard test on every screen. The agent also checks focus and contrast by eye, because automated checks miss some cases, such as text inside charts.
3. Screenshots of every screen, checked by eye against the mockup and the brand.
4. The agent's full run-through in Chrome (success criterion 10), fixing what it finds.
5. A last check of `docs/STATUS.md`, following its steps as a new user would. Then the project owner tries it and has the final say.

**Done when:** `npm test` passes from a fresh copy and the run-through finds nothing left to fix.

## Risks

Highest first.

| Risk | What we do about it |
|---|---|
| **Dragging is slow or awkward with 500 deals.** Every card listens to the drag, and Won can hold hundreds. | Try the large data set at the start of phase 6. Keep cards from redrawing unless they change. If it's still slow, draw only the visible cards in long columns with TanStack Virtual, which the spec allows. |
| **A later migration deletes real data.** SQLite changes a table by copying and dropping it. With foreign keys on, dropping `deals` also deletes every deal's activities. A quick test confirmed this. | Run migrations with foreign keys off, each inside a transaction, then check the links before turning them back on. A test rebuilds `deals` in a filled database and counts every row. |
| **Quick moves overwrite each other.** A refetch after the first move can undo the second on screen. | Save moves one at a time, in order. Keep the moves not yet saved, and draw the board as the loaded deals with those moves made again on top, so a refetch at any moment can't undo one. Refetch after each move is saved. If a save fails, drop that move, which puts its card back, then refetch in case the board was out of date. |
| **Dates land on the wrong day or month.** JavaScript reads `2026-12-01` as UTC, which is November 30 in the US. | All date reading goes through `dates.ts`. Date and time values always carry their UTC mark. The date tests run in three time zones: Los Angeles, UTC and Kolkata. |
| **The app freezes without internet.** TanStack Query holds back requests when the browser says it's offline, even to this computer. | Set its network mode to "always". The offline test covers it. |
| **Libraries newer than the agent knows.** Several have had major releases, including TanStack Table 9, React Router 8, TypeScript 7, Vitest 5 and React Day Picker 10. | Read the installed version's own types and docs before using it. Commit the lock files. |
| **dnd-kit's main package is quiet.** `@dnd-kit/core` was last released in December 2024. Its replacement, `@dnd-kit/react`, is still at 0.5. | Use `@dnd-kit/core` with `@dnd-kit/sortable`, which accept React 19. Keep dnd-kit inside `crm/pages/pipeline/`, so it can be swapped. |
| **Windows differs from Mac and Linux:** stopping servers, and where the virtual environment keeps Python. | `setup.mjs` and `dev.mjs` handle both. We can only test on this Windows computer, so Mac and Linux stay unproven until someone tries them. `STATUS.md` will say so. |
| **Console errors that aren't bugs.** Chrome logs every 4xx reply as an error, and Recharts warns when drawn at zero size. | Check forms in the browser first, so a 4xx is rare. Give charts a size from the start. A test that causes a 4xx or a failed request on purpose allows only that one message. |
| **Tests that depend on the date.** The sample data moves with today, and midnight or the first of the month can break it. | Functions take today as an input. Sample data is tested on January 1, February 29, the first of a month and December 31. |
| **The follow-ups panel barely fits above the fold.** It ends about 20px above it in the mockup. | A layout test at 1440 × 900. |

## Proof

`npm test` runs everything below except the checks done by people. Tests use their own database and ports 5183 and 8010, and the start-up test uses 5184 and 8011.

### Frontend unit tests (Vitest)

| File | Proves |
|---|---|
| `contrast.test.ts` | Every text and background pair in spec 2.5 reaches 4.5:1, or 3:1 for large text, using the colours in `index.css`. |
| `dates.test.ts` | Reading dates, grouping by month and counting days between dates are right in all three time zones and across a year end. How long ago something was, with commas in a count. |
| `stages.test.ts` | Which stages are open, and each one's usual probability. Late means before today, not today, and only for open deals. |
| `format.test.ts` | `$48,500`, `$21k`, `$2.2M`, and that $999,999 doesn't show as `$1000k`. Dates show as Mar 12, 2026. |
| `metrics.test.ts` | Revenue and deals won by month, with a win counted in its month. Open pipeline, expected revenue, and win rate, including with no closed deals. |
| `followUps.test.ts` | Grouped as overdue, today and next 14 days, with done ones and day 15 left out. The 6 the panel shows: the sample mix of 3, 2 and 1, each group short in turn, more than 3 due today, only overdue ones, and fewer than 6 in all. |
| `funnel.test.ts` | Reach, share carried on and value lost. Covers a deal lost from Proposal, one lost with no entries, one reopened, one moved from Won to Lost, and an empty database. |
| `board.test.ts` | Order and totals before and after a move: up, down, to another column, to an empty column and to the end. Probability and close date after a move to Won, to Lost and back to open. |
| `timelines.test.ts` | A contact's timeline includes their deals' entries, and an organization's includes everything on its contacts and deals, with nothing twice. Newest first, ties by when saved. They follow the current links. A contact's last activity is the newest of these, deals included. The 6 newest entries of any kind. |
| `search.test.ts` | Matches any text column, ignoring case, including linked names. An accent typed as a separate mark finds the letter that has it, and the other way round. Case is compared the way the backend compares it, so "strasse" finds "Straße", the same on a computer set to Turkish. It counts the names in `sameNames.json` as the same, and no others. |
| `schemas.test.ts` | Required fields, email format, value from 0 to 100,000,000, whole dollars only, 2,000-character descriptions, duplicate organization names compared the way the backend compares them, whatever the computer's language. |
| `messages.test.ts` | Move messages and delete warnings, with one, several and no linked records. The follow-up line's four wordings, with commas in both counts. A card's place on the board, for screen readers. The greeting by time of day. |
| `DealForm.test.tsx` | Changing the stage updates the probability, which can then be changed by hand. Won and Lost lock it. Contacts are limited to the chosen organization, and the picker is disabled until there is one. The default close date is 30 days out, or today at Won or Lost, and one set by hand is kept. |
| `DataTable.test.tsx` | Sorting both ways, paging, the "1–25 of 312" footer, and search going back to page 1. A page left empty by a delete moves back without ever being drawn empty. |
| `records.test.ts` | A linked record's name, or nothing when the link is blank. Names in order whatever their case or accents. A record's open deals first, soonest to close, then its closed ones, newest first. |
| `rows.test.ts` | An organization's row counts its contacts and open deals. A contact's has their organization and their timeline's newest date, deals included. A deal's has its links' names and its expected revenue. |
| `focus.test.tsx` | Closing a dialog gives the focus back to the button that opened it, or to the one that took its place, or else to the first control nearby. |
| `RecordDialog.test.tsx` | A failed save shows each message under its field, and a message about a field that isn't on the form in the backend's words, above the buttons. With no answer, it says why. |
| `queries.test.tsx` | A change of any kind that fails loads all four lists again, so the screen shows how things are. |
| `DashboardPage.test.tsx` | Every count on the dashboard, and in what a screen reader hears, is written with commas. The flow band says there are no deals yet only when there are none. With only deals closed over 12 months ago, it and both charts say what they leave out. |

### Backend unit tests (pytest)

| File | Proves |
|---|---|
| `test_stage_rules.py` | Every stage's usual probability. A hand-set one kept until the stage changes. The stage change entry. Close date becomes today on Won and Lost and is kept on reopening. The contact becomes a customer, gets one entry, and stays one on reopening. Nothing happens with no main contact. A deal added at Won makes a customer and has no stage change entry. If any part fails, nothing is saved. |
| `test_moves.py` | Renumbering within and between columns, first, last and past the end. No entry for a move within a column. New deals and form changes go to the top. |
| `test_links.py` | Links required on add. A value can't be cleared, and a blank can stay blank. The contact must work at the deal's organization, checked only when either one changes. The contact can't be changed while the organization is None, but the deal can still be saved. |
| `test_deletes.py` | What's kept, set to None and removed, for each kind of record. A deleted record's number is never used again. |
| `test_activities.py` | Only note, call and email can be logged. Exactly one of contact and deal. Automatic entries return 409 on edit and delete. Follow-ups marked done and not done. Done is only kept with a follow-up date, when logged as when edited. |
| `test_validation.py` | Organization names unique whatever the case, accents included, counting the names in `sameNames.json` as the same, as the browser does. Value limits, email, and the error shape. `https://` added to a website that has none, and other kinds of address refused. Defaults for a new contact and a new deal. 404 for a missing record of each kind. |
| `test_migrations.py` | A new database reaches the latest tables. Migrations match the table definitions, including checks and delete rules, which Alembic's own comparison can miss. Rebuilding `deals` in a filled database keeps every row. A failed migration changes nothing, and one that breaks links says how many. |
| `test_sample_data.py` | Every rule in spec 1.7 and the sample business's range of deal values, for both sizes, on each of the dates listed in Risks. The same day gives the same data. |
| `test_start_and_cli.py` | A new database gets sample data. An emptied one stays empty, and changes are kept, after a restart. An interrupted first start recovers. Seed and empty bring an older database up to date first. They show counts and act only on "yes", and "no" never creates a file. Seed and reset number the sample records from 1, and a record added afterwards never takes a number used before. The reset address doesn't exist outside tests, and the test switch refuses to start without a database of its own, however the real one's path is written. No backend test can reach the real database. |
| `test_security.py` | Every address answers only requests sent to `localhost` or `127.0.0.1`. A change sent as a form or as plain text, the way any web page can send one without asking the browser first, is refused, and the same change sent as JSON is saved. No other site is allowed to read the answers. |
| `test_plan.py` | Proof, in this plan, names every test file, and every file it names is there. The plan names every test helper too. |

### End-to-end tests (Playwright Test, installed Chrome)

Tests run one at a time, because they share a database. Each one fails on any console error or warning.

| File | Criterion | Proves |
|---|---|---|
| `start.spec.ts` | 1, 2 | `npm run dev`'s script starts both servers and prints its line. A change made in the app is there after a stop and a start. A port in use gets the plain message. Neither server answers on the computer's network address. |
| `screens.spec.ts` | 1, 7 | The app opens on the dashboard, and every screen shows sample data. An unknown address shows Not found. Every screen passes the axe checks for contrast and labels. With no data, every screen shows its empty message. With the backend not answering, it says the data can't be loaded. Takes a screenshot of every screen. At 1440 × 900 the follow-ups panel is fully visible. At 1280 × 720 and 1440 × 900, no screen scrolls sideways, all six columns fit, and the longest form's Save button can be reached. |
| `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` | 2, 3 | Add, search, sort, page, edit and delete, each still there after a reload. Required links. The delete dialog's counts, and None on linked records afterwards. The status filter and its counts. Industry suggestions. A website typed without `https://` works as a link. A failed save keeps the form open with what was typed, and a failed delete keeps the record. |
| `records.spec.ts` | 3, 5 | Linked records on each page. Deal entries on the contact's and organization's timelines, naming the deal and linking to it. The contact table's last activity matches the top of the contact's timeline. Deleting from a record's page goes back to its table. A missing record shows Not found. |
| `activities.spec.ts` | 5 | Logging with a follow-up on a contact and on a deal, newest first. Editing, and deleting after being asked. Stage changes have no Edit or Delete. Marking a follow-up done takes it off the dashboard, and if saving fails, the checkbox goes back and a message says so. |
| `pipeline.spec.ts` | 4 | Drag to another column: stage, probability and totals change at once, and the deals table agrees. Drag within a column. Both survive a reload. Drag to Won: close date, customer and message. Reopening keeps the customer. Add in a column. Late badges. Moving by keyboard. Two quick moves both stick. A failed save puts the card back, and one that failed because the deal has gone brings the board up to date. A long column scrolls. |
| `dashboard.spec.ts` | 6 | Every figure matches one worked out separately from the API's data. Figures change after a win and after a new follow-up. The follow-ups panel shows 3 overdue, 2 due today and 1 upcoming, and "10 more follow-ups" opens the whole list. |
| `keyboard.spec.ts` | 2, 4, 5 | With the keyboard alone: add, edit and delete a record, use each table, log an activity and change a stage. Focus can be seen at every step. Moving a card is in `pipeline.spec.ts`. |
| `offline.spec.ts` | 1 | With everything outside this computer blocked and the browser reporting no connection, every screen works in the brand's fonts, and a move is saved. |
| `speed.spec.ts` | 8 | With the large set, each screen shows its data within 1 second, and search, sort, paging and the filter within 200 milliseconds. The test reports the real times and fails at twice the budget, to allow for test timing. |
| `questions.spec.ts` | 9 | Each of the five questions is answered within two clicks of the dashboard. |
| `elsewhere.spec.ts` | 2, 5 | With a record deleted in another tab: editing, deleting, ticking a follow-up or logging an activity on it says why, keeps what was typed, and its page then says Not found. Its row, timeline entry or picker option goes. A dialog left open stays open while the screen catches up. |
| `security.spec.ts` | 1 | Both running servers answer only requests sent to this computer's own names. |

### Checked by people

- **Against the mockup and brand (criterion 7):** the agent compares the screenshots of every screen with `docs/mockups/mockup-3-flow-led.png` and the brand skill.
- **In Chrome (criterion 10):** the agent does every action in the intent by hand, including Ctrl+C on `npm run dev`, `npm run seed` and `npm run empty`, with the console open. Then the project owner does the same and decides whether it's done.
- **Focus and contrast:** the agent looks at both on every screen in phase 8, including text inside the charts and the flow band.
- **Speed (criterion 8):** the real times from `speed.spec.ts` are compared with the spec's budgets, not with the test's looser limit.

## Traceability

Every requirement in `docs/spec.md`, in the spec's order, with the phase that delivers it. Where there are several phases, the rule usually comes first and the screens follow. If the spec changes, update this table too.

| Spec | Requirement | Phase |
|---|---|---|
| Concern 1 | Stage colours, with Won Midnight and Lost Raspberry | 1 |
| Concern 2 | Fonts ship with the app | 1 |
| Concern 3 | A reopened deal keeps its close date and shows late from the next day | 2, 4 |
| Concern 4 | No undo; a message names everything that changed | 5, 6 |
| Concern 4 | Status and close date can be put right by editing | 4 |
| Concern 5 | Organization timeline includes automatic entries | 4, 5 |
| Concern 6 | Timelines follow the current links | 4, 5 |
| Concern 7 | Deal form offers only the organization's contacts | 4 |
| Concern 7 | Backend checks this on add and on change; deals of contacts who move are untouched | 2 |
| Other decisions | Sample business and deal sizes | 3 |
| Other decisions | Required fields | 2, 4, 5 |
| Other decisions | Default close date | 2, 4 |
| Other decisions | Whole US dollars, 0 to 100,000,000, with $ and separators | 2, 4 |
| Other decisions | Won and Lost probabilities are fixed | 2, 4 |
| Other decisions | Local time zone, US-style dates | 4 |
| Other decisions | Charts cover 12 months; follow-ups cover 14 days | 7 |
| Other decisions | 25 rows a page; search matches any text column | 4 |
| Other decisions | New cards land at the top | 2, 6 |
| Other decisions | Both servers listen on 127.0.0.1 only | 1 |
| Other decisions | Ports 5173 and 8000, with variables to change them | 1 |
| Other decisions | Migrations applied on start | 2 |
| Other decisions | Large data set | 3 |
| Chosen mockup | Dashboard and pipeline match mockup 3 | 6, 7, 8 |
| Chosen mockup | Follow-up line and "10 more follow-ups" | 7 |
| Chosen mockup | Same icon rail on every screen | 1 |
| Chosen mockup | Six columns fit, with arrow-shaped headers | 6 |
| Chosen mockup | Figures strip, flow band, agenda of 6, tinted rows, 6 newest entries | 7 |
| Chosen mockup | Panel and card shapes; probability ring | 1, 6 |
| 1.1 Organization | Name required and unique, ignoring case | 2, 4 |
| 1.1 Organization | Website optional, `https://` added, shown as a link | 2, 4, 5 |
| 1.1 Organization | Industry optional, with suggestions | 2, 4 |
| 1.1 Organization | Notes optional | 2, 4, 5 |
| 1.1 Contact | Name required; email format checked; phone and job title optional | 2, 4 |
| 1.1 Contact | Organization required on add | 2, 4 |
| 1.1 Contact | Status required, defaults to Lead | 2, 4 |
| 1.1 Deal | Name, links, stage, value and close date required | 2, 4 |
| 1.1 Deal | Probability 0 to 100, the stage's usual one unless set by hand | 2, 4 |
| 1.1 Deal | Position in its column, not shown | 2, 6 |
| 1.1 Activity | Only note, call and email can be chosen | 2, 5 |
| 1.1 Activity | Belongs to exactly one contact or deal | 2 |
| 1.1 Activity | Description required, up to 2,000 characters | 2, 5 |
| 1.1 Activity | Time defaults to now; follow-up date optional; done defaults to no | 2, 5 |
| 1.1 Activity | From and to stages only on stage changes | 2 |
| 1.1 | Definitions of open and late | 4 |
| 1.2 | Same rules from the form, the deal page and the board | 2, 4, 5, 6 |
| 1.2 | Moving within a column changes only position | 2, 6 |
| 1.2 rule 1 | Stage sets the usual probability; a hand-set one lasts until the next change | 2 |
| 1.2 rule 1 | The form updates probability straight away | 4 |
| 1.2 rule 2 | Stage change entry | 2 |
| 1.2 rule 3 | Close date becomes today on Won or Lost, kept on reopening | 2 |
| 1.2 rule 4 | Winning makes the contact a customer, with an entry; reopening doesn't undo it | 2 |
| 1.2 rule 4 | Nothing happens without a main contact | 2 |
| 1.2 rule 5 | A deal added at Won makes a customer, with no stage change entry | 2 |
| 1.2 rule 6 | A deal goes where it's dropped, otherwise to the top | 2, 6 |
| 1.2 | The whole change is saved in one transaction | 2 |
| 1.3 | Links required on add | 2, 4 |
| 1.3 | A link can be changed but not cleared; blank ones show None and can stay blank | 2, 4 |
| 1.3 | Main contact locked while the organization is None | 2, 4 |
| 1.3 | Deleting an organization keeps its contacts and deals | 2 |
| 1.3 | Deleting a contact removes their activities and keeps their deals | 2 |
| 1.3 | Deleting a deal removes its activities | 2 |
| 1.3 | Deleting an activity removes only that; automatic entries can't be deleted | 2, 5 |
| 1.3 | Every delete asks first, with real counts: records, then activities | 4, 5 |
| 1.4 | Log on a contact or deal; mark follow-ups done or not done | 5 |
| 1.4 | Logged activities can be edited; automatic ones can't | 2, 5 |
| 1.4 | What the three timelines show | 4, 5 |
| 1.4 | Newest first, ties by when saved | 4, 5 |
| 1.4 | Entries from another record name it and link to it | 5 |
| 1.4 | Dashboard follow-ups and the 6 newest entries | 7 |
| 1.5 | All addresses exist | 1 |
| 1.5 | Not found for an unknown address | 1 |
| 1.5 | Not found for a record that doesn't exist | 5 |
| 1.5 | Tables: search, sort, paging, Add, Edit, Delete, row click | 4 |
| 1.5 | Contact status filter with counts | 4 |
| 1.6 | `npm run dev` and `npm test` | 1 |
| 1.6 | `npm run seed`, `-- --large` and `npm run empty`, asking first | 3 |
| 1.6 | Checks Node and uv, and says where the install steps are | 1 |
| 1.6 | First run installs the rest; later runs work offline | 1 |
| 1.6 | Waits for both servers and prints the address | 1 |
| 1.6 | Ctrl+C stops both; plain message if a port is in use | 1 |
| 1.6 | Seed and empty work while the app runs; only "yes" acts | 3 |
| 1.6 | Sample data only goes into a new database; an emptied one stays empty | 3 |
| 1.6 | `docs/STATUS.md`: installing, then the commands and the database file | 1, 2, 3 |
| 1.7 | Repeatable, with dates relative to the day it's seeded | 3 |
| 1.7 | Numbers and mix of organizations, contacts, deals, activities and follow-ups | 3 |
| 1.7 | Every contact has an organization, main contacts work at the deal's, and won deals' contacts are customers | 3 |
| 1.7 | Stage history in order, before the close date | 3 |
| 1.7 | Fictional names, `.example` addresses, 555-01xx numbers | 3 |
| 1.7 | Large set follows the same rules | 3 |
| 1.8 | Screens within 1 second; tables within 200 ms | 8 |
| 1.8 | Board figures change as a card lands | 6 |
| 1.8 | Saved before shown as done; a failed save goes back and says so | 4, 5, 6, 7 |
| 1.8 | Works in Chrome at 1280 × 720 or larger | 4 to 7 |
| 1.8 | Works offline after the first run | 1, 8 |
| 1.8 | No console errors or warnings | 1 onwards |
| 1.8 | Everything works by keyboard, cards included | 4 to 8 |
| 1.8 | Visible focus and labelled fields | 4 to 8 |
| 1.8 | WCAG AA contrast | 1 onwards |
| 2.1 | Frontend passes `/api` to the backend | 1 |
| 2.1 | Four lists loaded once and cached; affected ones refetched | 4, 5 |
| 2.1 | Figures are pure functions in the frontend | 4 to 7 |
| 2.1 | Backend owns the rules that change data | 2 |
| 2.1 | Board updates first, then saves, and goes back on failure | 6 |
| 2.1 | Database path, and the variable to change it | 2 |
| 2.1 | Folders by business area, with imports going one way | 1 onwards |
| 2.1 | The scripts use only what comes with Node | 1 |
| 2.2 | Libraries: base, icons, fonts, routing and test runners | 1 |
| 2.2 | Libraries: database and migrations | 2 |
| 2.2 | Libraries: data, tables, forms, dates and messages | 4 |
| 2.2 | Libraries: dnd-kit, then Recharts | 6, 7 |
| 2.3 | Four tables with delete rules, checks and indexes | 2 |
| 2.3 | Times stored in UTC and shown in local time | 2, 4, 5 |
| 2.3 | Migrations run on start, keep data and match the tables | 2 |
| 2.3 | Every later change to the tables is a new migration | 2 onwards |
| 2.3 | A new database gets the sample data | 3 |
| 2.3 | Seed and empty apply migrations first | 3 |
| 2.4 | Health address | 1 |
| 2.4 | Organization, contact, deal, move and activity addresses | 2 |
| 2.4 | 422 for each field, 404 for a missing record, 409 for automatic entries | 2 |
| 2.4 | Test reset, in tests only | 3 |
| 2.5 | Colours, light mode only | 1 |
| 2.5 | Darker fills behind small white text; a text shade for each tint | 1 |
| 2.5 | Stage, status, Late and Overdue badges | 4, 7 |
| 2.5 | Three fonts, each in its place | 1 |
| 2.5 | Corner sizes, shadows, no edge lines | 1 |
| 2.5 | One gradient at most | 7 |
| 2.5 | Plain tone and short labels | 4 to 7 |
| 2.5 | Empty states say what to do next | 4 to 7 |
| 2.6 | Navigation rail, with the current section marked | 1 |
| 2.6 | Page header with its main action | 4 to 7 |
| 2.6 | Fits 1280px wide | 4 to 7 |
| 2.7 | Date, greeting and follow-up line | 7 |
| 2.7 | Four figures; a won deal counts in the month of its close date | 7 |
| 2.7 | Flow band: blocks, labels, share carried on, value lost | 7 |
| 2.7 | How reach is worked out, Won to Lost included | 7 |
| 2.7 | Revenue won chart | 7 |
| 2.7 | Follow-ups: the mix of 6, overdue count, link to the rest, Mark done | 7 |
| 2.7 | Equal heights; follow-ups above the fold | 7 |
| 2.7 | Deals won and lost, open pipeline, recent activity | 7 |
| 2.7 | Changes show straight away | 7 |
| 2.8 | Columns of the three tables, with their default sorts | 4 |
| 2.8 | Last activity counts the contact's whole timeline | 4 |
| 2.8 | Sort arrows, footer, search going back to page 1 | 4 |
| 2.8 | Row menu, Late badge, None, status filter | 4 |
| 2.9 | Organization page: facts, three figures, linked records, timeline | 5 |
| 2.9 | Contact page: facts, email and phone links, deals, timeline | 5 |
| 2.9 | Deal page: facts, expected revenue, timeline | 5 |
| 2.9 | Stage bar | 5 |
| 2.9 | Log activity form | 5 |
| 2.9 | Timeline entries; automatic ones drawn quieter | 5 |
| 2.10 | Header with two figures and "New deal" | 6 |
| 2.10 | Six columns: headers, figures, own scrolling, "Add deal" | 6 |
| 2.10 | Cards and their contents; a click opens the deal | 6 |
| 2.10 | Dragging by mouse and keyboard, saved, with a message | 6 |
| 2.10 | Every deal on the board | 6 |
| 2.11 | Same dialog for add and edit; searchable pickers | 4 |
| 2.11 | Errors under fields; Save disabled while saving; message when saved | 4 |
| 2.11 | Delete dialog, with Cancel focused | 4 |
| 2.11 | Deleting from a record's page goes back to its table | 5 |
| Part 3 | `npm test` runs all three kinds and fails if any fail | 1 |
| Part 3 | Tests use their own ports and database, reset when needed | 1, 3 |
| Part 3 | Vitest: late, formatting, search, form schemas and timelines | 4 |
| Part 3 | Vitest: board, then dashboard figures | 6, 7 |
| Part 3 | pytest: rules, moves, links, deletes, automatic entries, migrations, validation | 2 |
| Part 3 | pytest: seed, empty and sample data | 3 |
| Part 3 | Criterion 1: opens on the dashboard, with sample data on every screen | 7 |
| Part 3 | Criterion 2: the three tables | 4 |
| Part 3 | Criterion 3: filter, then linked records and timelines | 4, 5 |
| Part 3 | Criterion 4: pipeline | 6 |
| Part 3 | Criterion 5: activities, then follow-ups leaving the dashboard | 5, 7 |
| Part 3 | Criterion 6: dashboard figures | 7 |
| Part 3 | Criterion 7: layout, then screenshots | 6, 7, 8 |
| Part 3 | Criterion 8: speed | 8 |
| Part 3 | Criterion 9: each question within two clicks | 7 |
| Part 3 | Criterion 10: run-through by people | 8 |
