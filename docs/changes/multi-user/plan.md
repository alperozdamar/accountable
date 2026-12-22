# Plan: sign-in, search and a user menu

How to build `intent.md`, as described by `docs/spec.md` and the area files `accounts.md`, `search.md`, `deployment.md`, `security.md` and `dark-mode.md` (R57 to R85, decisions 11 to 17). Nothing here is built yet.

## Choices that need the person's yes

**Approved by the person: all three dependencies below.** Still open: confirm in Supabase (Project Settings, JWT Keys) that the project signs with an asymmetric key before Part 1A starts (see Risks).

Two new dependencies on top of the intent's "no new dependencies unless the plan makes the case":

1. **`psycopg[binary]` (backend).** SQLAlchemy needs a Postgres driver to reach Supabase, and there is no way around one. psycopg 3 is the one SQLAlchemy recommends.
2. **`PyJWT[crypto]` (backend).** The backend must check Supabase's token on every request (decision 14) using only `SUPABASE_URL`, with no secret in the settings. Supabase signs tokens with a key it publishes at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`. PyJWT checks the signature, expiry and audience against that key, and caches the key, so a request costs no network call. The other way is to call Supabase's `/auth/v1/user` on every request, which needs no dependency but adds a round trip to every API call and makes every unit test depend on a fake Supabase. Tests can generate their own EC key and keep the check offline.
3. **`@supabase/supabase-js` (frontend).** It handles sign-in, keeps the session in local storage, and refreshes the token (R64). Doing that by hand against Supabase's REST API is more code than the library and easy to get wrong.

Nothing else is added. `.env` is read by a small parser in `config.py`, not by `python-dotenv`, and only when the app starts for real (never in tests).

## Files that change

Each part owns its files outright: no file appears under two parts. The parts are numbered in the order they can start. Parts 1A and 1B can run at the same time. Part 2A needs 1A, and 2B needs 1B and 2A. Part 3 needs 1B.

### Part 1A: backend, sign-in and database

**New**
- `backend/auth.py`: the `CurrentUser` dependency. Reads `Authorization: Bearer`, checks it against Supabase's key with PyJWT, and returns `{id, email}`. With `ACCOUNTABLE_TEST_AUTH=1` and a SQLite database it also accepts the test-only token `test:<email>` and nothing else (R83). Answers 401 `{ "detail": "Sign in to continue" }` otherwise.
- `backend/migrations/versions/0002_who_added.py`: the eight new columns (see below).
- `backend/tests/test_auth.py`, `backend/tests/test_who_added.py`, `backend/tests/test_settings.py`

**Changed**
- `backend/config.py`: reads `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_HOSTS`. Names the missing ones and refuses to start (R77), unless `ACCOUNTABLE_DB` is set, which is what tests, e2e and `npm run seed` use. Loads `.env` only on a real start. Adds `test_auth_enabled()`.
- `backend/db.py`: `make_engine` builds a Postgres engine from `DATABASE_URL` (psycopg, `prepare_threshold=None` so Supabase's pooler works) or the SQLite engine as before, and the SQLite-only foreign key pragma runs only on SQLite. Adds the eight columns to the four tables.
- `backend/migrations/env.py` and `backend/migrations/versions/0001_first_tables.py`: migrations run on whichever engine the app uses. 0001 is made safe for Postgres without changing what SQLite gets: `NOCASE` only on SQLite, with a lower-case unique index on `organizations.name` on Postgres, and the `follow_up_done` default written as a real boolean. This edits an applied migration, so the SQLite result must stay identical (test in `test_migrations.py`).
- `backend/main.py`: every route except `GET /api/health` requires `CurrentUser`; `ALLOWED_HOSTS` adds the setting's hostname (R52); serves `frontend/dist` for every path not under `/api`, with `index.html` as the fallback (R79); `create_app` takes the settings. Phase 2 adds the one line that registers the search router.
- `backend/schemas.py`: the record models gain `created_by_email` and `created_at`, read-only; the write models refuse `created_by_*` and `updated_by_*` (R69).
- `backend/queries.py`, `backend/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py`: stamp the user on insert and update (stage moves stamp the moving user), and return `created_by_email`. Dashboard and pipeline only change where they return records.
- `backend/seed.py`: leaves the user columns empty. `python -m backend.seed` refuses unless it is on the local SQLite file (R81).
- `backend/tests/conftest.py`: a signed-in `client` and `seeded_client` (default header `Bearer test:ann@example.com`), plus a `signed_out_client`.
- Existing backend tests change only where a record's shape grew: `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_activities.py`, `test_move.py`, `test_seed.py`, `test_security.py` (hosts and 401s), `test_migrations.py`, `test_pipeline.py`, `test_dashboard.py`, `test_persistence.py`, `test_limits.py`, `test_ids.py`, `test_rules.py` only if they break.
- `pyproject.toml` and `uv.lock`: the two backend dependencies.
- `.env.example` (new), `render.yaml` (new): R77, R80. `render.yaml` lists the three Supabase settings and `ALLOWED_HOSTS` with `sync: false` and no values, the build (`npm ci && npm run build`, `uv sync`), the start (migrations run in the lifespan), and the health check.
- `README.md`: the settings, running with the internet, and running as Render does (R82).

### Part 1B: frontend, sign-in and who added

**New**
- `frontend/src/lib/supabase.ts`: the one Supabase client, built from the build-time settings.
- `frontend/src/auth/AuthProvider.tsx` (the session, `useAuth`, `signIn`, `signOut`), `frontend/src/auth/SignIn.tsx`, `frontend/src/auth/initials.ts`
- `frontend/src/styles/signin.css`
- tests: `auth/AuthProvider.test.tsx`, `auth/SignIn.test.tsx`, `auth/initials.test.ts`, `components/AddedBy.test.tsx`
- `frontend/src/components/AddedBy.tsx`: the "Added by" row and the timeline's email.

**Changed**
- `frontend/src/main.tsx`, `frontend/src/App.tsx`: wrap in `AuthProvider`; signed out shows `SignIn`, remembering the page asked for (R62, R63). Not `Shell.tsx`: that is Part 3.
- `frontend/src/api/client.ts`: sends `Authorization: Bearer` with every call; on a 401 signs out and shows the sign-in screen (R64). `client.test.ts` is updated.
- `frontend/src/api/types.ts`: `created_by_email`, `created_at` on the records and activities.
- `frontend/src/pages/OrganizationPage.tsx`, `ContactPage.tsx`, `DealPage.tsx`, `frontend/src/components/Timeline.tsx`, `ActivitySection.tsx`: show `AddedBy` (R70).
- `frontend/vite.config.ts`: reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the root `.env` or the environment into the build, and nothing else (R84). A dummy value is used for unit tests.
- `frontend/src/test/api.ts`, `fixtures.ts`, `render.tsx`: a fake signed-in user, and the fake API adds the new fields. Page tests (`Organizations.test.tsx`, `Contacts.test.tsx`, `Deals.test.tsx`, `RecordPages.test.tsx`, `Pipeline.test.tsx`, `Dashboard.test.tsx`) change only if they break.
- `frontend/package.json`, `package-lock.json`: `@supabase/supabase-js`.

### Part 1C: end-to-end tests and tooling

**Changed**
- `e2e/playwright.config.ts`: the API gets `ACCOUNTABLE_TEST_AUTH=1` and no Supabase settings; Vite gets dummy `SUPABASE_URL` and key, never reachable.
- `e2e/fixtures.ts`: `signIn(page, email)` puts a `test:<email>` session into local storage before the page loads, so supabase-js finds a session and never calls Supabase. `apiGet`, `reseed` send the test token too. Every spec uses it.
- `e2e/global-setup.ts`: the reset call sends the token.
- `e2e/activities.spec.ts`, `dashboard.spec.ts`, `persistence.spec.ts`, `pipeline.spec.ts`, `tables.spec.ts`, `theme.spec.ts`: sign in first; `theme.spec.ts` moves to the menu in Part 3.
- `e2e/screenshots.mjs` and `.claude/agents/ui-check.md`: sign in the same test-only way (`ACCOUNTABLE_TEST_AUTH=1`).
- `scripts/dev.mjs`, `scripts/data.mjs`, `scripts/test.mjs`, `scripts/check.mjs`: `dev` fails early with the missing settings named; `seed` and tests strip `DATABASE_URL` and the Supabase settings from the environment they pass on, so a real `.env` is never touched. Each is checked against its own tests before it changes.
- `.github/workflows/ci.yml`: needs no secrets; changes only if the new dependencies need a step.

**New**
- `e2e/signin.spec.ts`, `e2e/who-added.spec.ts`

### Part 2A: backend, search

**New**
- `backend/routers/search.py`: `GET /api/search?q=` (R72 to R75 on the API side). `q` is validated as 200 characters or fewer, under 2 characters answers empty lists. Matches with `lower(column) LIKE '%' || lower(:q) || '%' ESCAPE '\'`, with `%`, `_` and `\` in `q` escaped, so it runs the same on SQLite and Postgres and not with `ILIKE`. Contacts match on first, last or `first || ' ' || last`. Five per group, ordered by name, then id. Organization name comes from a join.
- `backend/tests/test_search.py`

**Changed (by Part 1A, in phase 2)**
- `backend/main.py`: the one line that registers `search`. It stays Part 1A's file so there is one owner.

### Part 2B: frontend, search

**New**
- `frontend/src/api/search.ts`: the `useSearch(q)` hook and the result types. Kept out of `hooks.ts` and `types.ts` so no other part touches them.
- `frontend/src/components/SearchBox.tsx`: the combobox (R72 to R76): debounced at 200 ms, results grouped, arrow keys, Enter, Escape, `/` to focus, `role="combobox"` and `aria-activedescendant`, a live region saying the number of results.
- `frontend/src/styles/search.css`
- tests: `components/SearchBox.test.tsx`, `api/search.test.tsx`

Part 2B does not edit the top bar. It ships `SearchBox` and is shown in place by Part 3.

### Part 3: frontend, top bar and user menu

**New**
- `frontend/src/components/TopBar.tsx`: the bar, holding `SearchBox` and `UserMenu`.
- `frontend/src/components/UserMenu.tsx`: the initials button, the email, the theme radios, "Sign out" (R67, R68, R57), with focus returned to the button on Escape.
- `frontend/src/styles/topbar.css`
- tests: `components/TopBar.test.tsx`, `components/UserMenu.test.tsx`
- `e2e/search.spec.ts`, `e2e/user-menu.spec.ts`

**Changed**
- `frontend/src/components/Shell.tsx`: adds `TopBar`, removes the sidebar's `ThemeToggle`.
- `frontend/src/lib/useTheme.ts` and `theme.ts`: only if the menu needs a different shape from `ThemeToggle`; the stored values and the pre-paint script in `index.html` stay the same (decision 11). Sign-out must not clear the stored theme (R58).
- `frontend/src/components/ThemeToggle.tsx` and `ThemeToggle.test.tsx`: deleted, as the menu replaces them. Their test cases move into `UserMenu.test.tsx`.
- `frontend/src/styles/app.css`: removes the old toggle's rules, and moves the page below the bar. This is the only part touching it.
- `e2e/theme.spec.ts`: goes through the menu (this file moves from Part 1C to here).

### Docs (whoever finishes)

- `docs/STATUS.md`, and `docs/TECH_STACK.md` for the three new dependencies and the settings. `docs/STANDARDS.md` is only suggested to, not edited.

## Order of work

**Phase 1: sign-in and the database.** The foundation. Nothing in search or the menu works without a signed-in user.
1. Part 1A starts with the tests that fail first: settings, 401 on every route, `/health` open, the user stamped, the host rules. Then `config.py`, `db.py` and the migration pair, `auth.py`, the routers and `main.py`.
2. Part 1B and Part 1C run alongside it, since the backend's contract (the `Authorization` header, `test:` tokens, the 401 body, `created_by_email`) is fixed in this plan.
3. Run the whole of `npm run check`. Then start the app on SQLite with test auth, sign in, and see "Added by".
4. Run it for real, once, by hand: a Supabase project with one user, `DATABASE_URL` pointing at its session pooler, `npm run build`, one process serving everything (success criterion 6).

**Phase 2: search.** Part 2A and Part 2B can run at the same time, since the API shape is in `search.md`. Part 1A adds the registration line. At the end of the phase, `SearchBox` exists and works on its own in its tests, but isn't in the page yet.

**Phase 3: the user menu.** Part 3 puts the top bar, the search and the menu in the shell, and moves the theme. Then the Render deployment: `render.yaml` used on a free service with the Supabase settings and `ALLOWED_HOSTS` entered by hand.

At the end of each phase: `npm run check`, then update `docs/STATUS.md`. Review (`docs/REVIEW.md`) comes after Phase 3, as for any change.

## Risks

- **`NOCASE` and other SQLite-only choices break Postgres.** The first migration uses a SQLite collation, `server_default="0"` on a boolean, and the connection hook uses `PRAGMA`. Postgres rejects all three. The unit tests can't see it, since they run on SQLite. Mitigation: a dialect check in 0001, and the Phase 1 manual run against a real Supabase database before Part 1A is called done. Also a test that compiles the migrations' SQL for the Postgres dialect (offline mode, no server needed).
- **Supabase's connection details.** The direct database host is IPv6 only and Render's free plan reaches IPv4, so `DATABASE_URL` must be the **session pooler** address. The transaction pooler refuses prepared statements, hence `prepare_threshold=None`. A cold start on Render plus a first connection to Supabase can be slow, so the health check's timeout needs room.
- **Token checks depend on the project's key type.** `PyJWT` against the JWKS works for projects with Supabase's current asymmetric signing keys. A project still on the old shared secret signs with HS256, which can't be checked from `SUPABASE_URL` alone. To confirm in Phase 1 against the real project. If it is the old kind, the choice is to switch the project's keys in the dashboard, or add a `SUPABASE_JWT_SECRET` setting. That's a decision for the person, not one to make quietly.
- **The test-only sign-in must be unreachable in production (R83).** It needs `ACCOUNTABLE_TEST_AUTH=1` and a SQLite database. Tests cover: it is off by default, it is refused with `DATABASE_URL` set, and a `test:` token on a normal run gets 401. It is Part 1A's most important test, and the reviewer is told to read it first.
- **Unit tests under a second each.** Generating a key for the JWT tests is the slow part. Use EC P-256, once per test session; never RSA. `test_settings.py` and `test_auth.py` use no network and no sleeping. The JWKS fetch is replaced by a function the test passes in. The search's debounce is tested with fake timers.
- **supabase-js in jsdom and in e2e.** It starts timers and touches local storage and the network. Unit tests replace `lib/supabase.ts` as a whole. In e2e, a stored session that doesn't expire for a long time stops it from refreshing; if it still calls out, the console fixture (which fails on any console error) will say so.
- **The build needs the Supabase settings, the backend needs them at run time.** The frontend gets them at build, so changing them on Render means a rebuild. `npm run check` builds nothing with real values and must still pass with or without `.env` (success criterion 1), so `vite.config.ts` falls back to dummies only under Vitest and fails loudly in `npm run build` if they're missing.
- **Case-insensitive search on SQLite and Postgres can differ for non-ASCII letters.** SQLite's `lower()` handles only ASCII. The spec only promises "any case" for names as typed; accented capitals won't match on SQLite. Acceptable for the tests; noted in `search.md` if the person wants it.
- **Editing the applied migration 0001.** Safe only because no Postgres database has it yet. If SQLite databases in the wild already ran 0001, they skip it, so nothing changes for them.
- **Hosts.** The `ALLOWED_HOSTS` value is a single hostname; an empty or malformed one must not open the API to every host. Tests: unset means local only, and `*` is refused.
- **Free-plan idle sleep.** The first visit after a quiet spell is slow (decision 17). Nothing to fix; the README says so.

## Proof

Targets: every old and new unit test under a second, coverage still at least 80% in both halves, `npm run check` green with and without a `.env`, and no test reaching Supabase.

### Backend unit tests (pytest, SQLite)

- `test_settings.py`: with none of the settings and no `ACCOUNTABLE_DB`, startup fails and names all three; with one missing, names that one; with `ACCOUNTABLE_DB`, nothing is required; `.env` is never read when tests run; `ALLOWED_HOSTS` adds one host and refuses `*`.
- `test_auth.py` (own EC key, no network): a valid token gives the user's id and email; no header, a wrong scheme, garbage, an expired token, a wrong signature, a wrong audience and a token with no email each give 401 with `Sign in to continue`; `GET /api/health` answers `{"status": "ok"}` without a token; every other route in the app answers 401 without one (the test walks `app.routes`, so a new route can't be forgotten); a `test:` token is refused unless `ACCOUNTABLE_TEST_AUTH=1`, and refused again when `DATABASE_URL` is set.
- `test_who_added.py`: each of the four record types stores the id and email from the token on create, and the updater on every update; stage moves and activity follow-up toggles stamp the user; a body that contains `created_by_email` or `updated_by_id` is refused with 422, never obeyed; a different user's update changes `updated_by_*` and leaves `created_by_*`; seed records have no user.
- `test_search.py`: "acm" finds "Acme Corp" and "ACME"; a contact is found by first name, last name and both together ("ann ab"); a deal is found by name and shows its stage and organization; 5 per group, ordered; a group with no matches is empty; one character answers empty lists; 201 characters is 422; `%`, `_` and `\` in `q` match literally; signed out is 401.
- `test_migrations.py` (extended): 0001 then 0002 leave SQLite with the same tables plus the eight columns; the Postgres SQL compiles with no `NOCASE` and no `PRAGMA`; the lower-case unique name still refuses "acme" next to "Acme".
- Updated, not weakened: `test_security.py` (local hosts only, a Render hostname when set, 400 for any other, no CORS headers, `/api/test/reset` still a 404 unless turned on, the built frontend is served for `/deals/3` and not for `/api/nothing`), `test_seed.py` (`seed` refuses when `DATABASE_URL` is set to anything else).

### Frontend unit tests (Vitest)

- `AuthProvider.test.tsx`: no session shows the sign-in screen; a stored session shows the app; sign-out clears the session and the cached data; an expired session shows sign-in again.
- `SignIn.test.tsx`: labeled fields; a wrong password shows "That email or password is not right" and keeps the email, not the password; no sign-up or reset link; success goes to the page that was asked for.
- `client.test.ts` (extended): the bearer token goes on every verb; a 401 signs the person out; other errors are as before.
- `initials.test.ts`: `ann.able@x` is AA, `sam@x` is SA, `jo_ann-lee@x` takes the first two parts, a one-letter name is one letter.
- `AddedBy.test.tsx` and the record page tests: "Added by" with the email and date; "Sample data" with no user; the timeline's email after the time; stage moves name the user.
- `SearchBox.test.tsx`: nothing under 2 characters; grouped results with the group order; "No results for" and the text; arrows, Enter and Escape (text kept); `/` focuses it, but not while another field has focus; picking navigates to the record page and closes the dropdown; the combobox roles and the live count.
- `UserMenu.test.tsx` and `TopBar.test.tsx`: the menu opens and closes by keyboard, Escape returns focus; the radios set the theme at once, and System follows a change in the device's setting; sign-out keeps the stored theme; `Shell` has no toggle left.
- `tokens.test.ts` and `contrast.test.ts` keep passing with the new surfaces (menu panel and sign-in panel in both modes).

### End-to-end tests (Playwright, test-only sign-in, no Supabase)

- `signin.spec.ts`: signed out, each of `/`, `/deals` and `/deals/1` shows only the sign-in screen, and `GET /api/organizations` from the browser answers 401; with the test session the page asked for opens; a reload stays signed in; "Sign out" returns to the sign-in screen with no data left in the page.
- `who-added.spec.ts`: sign in as one test user, add an organization, a contact, a deal and a note; each shows that email as "Added by"; sample records show "Sample data"; a second user signing in sees the first user's records and can change them.
- `search.spec.ts`: type "acm" and see Acme under Organizations; a contact and a deal found by part of their names in other cases; pick one by mouse and one by keyboard and land on its page; `/` focuses the box; "No results for" appears for nonsense.
- `user-menu.spec.ts`: initials on the button; Dark is applied, survives a reload, and survives signing out and back in; System follows the browser's emulated colour scheme, including a change while open; the sidebar has no toggle.
- The existing eleven or so specs (`activities`, `dashboard`, `persistence`, `pipeline`, `tables`, `theme`) keep passing signed in, with the console staying empty, as the fixture requires.

### By hand, once (not in CI)

1. `npm run build`, then start the backend alone against a real Supabase project, with one user added in its dashboard: sign in with a real password, add a record, reload, sign out, sign in again (success criteria 2, 3 and 6).
2. Deploy `render.yaml` to a free web service with the settings entered in Render, and open its onrender.com address.
3. `ui-check` on every page in light and dark, with the menu open and the search dropdown open.
