# Independent review: `multi-user`

Review of `multi-user` against `main` (`90df25d`…`3f9bfbb`). Emphasis is on code quality and readability, with the passes in `docs/REVIEW.md` as well: bugs, security, spec and plan, `docs/STANDARDS.md`, and behavior the spec does not describe.

The change is large and mostly careful. Sign-in, who-added, search, the user menu, settings, and the test-only token are split into small modules with names that match the spec. Comments are short and mostly explain why. Auth, search SQL, and the settings loader are the clearest pieces. The findings below are what still gets in the way of reading the code, or of trusting it.

## Important

These should be fixed before merge.

### 1. Search can open a result from the previous query

`useSearch` keeps the last successful results on screen while the next query is in flight:

```33:40:frontend/src/api/search.ts
export function useSearch(text: string) {
  const q = text.trim();
  return useQuery({
    queryKey: ["search", q],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData, // the old results stay until the new ones arrive, so the list doesn't flash
  });
}
```

`SearchBox` treats that leftover `data` as the answer for the text now in the box. After the 200 ms debounce, typing a new name still shows the old matches until the new response arrives. Click or Enter then opens a record that does not match what was typed. R73 and R75 require the dropdown to show matches for the current text, and picking one to open that record.

The same leftover data also makes the live count describe the previous query.

The tests type one query and wait. They never change the query while a list is already open, so this path is untested.

### 2. A large id can 500 on Postgres

R54 says ids go up to 2^53, and anything outside that is a 4xx, never a 500. `PathId` and `Id` allow that range. The new Postgres tables use SQLAlchemy `Integer`, which is 32-bit (up to 2,147,483,647). A URL or body id such as `3000000000` is accepted by the API, then Postgres raises an out-of-range error. The SQLite tests never see this, because SQLite integers are 64-bit.

This is already noted in `docs/STATUS.md`. It is still a spec break on the database this change introduces. Ids on Postgres need to be 64-bit, or the allowed range needs to match what the database can store, with a 4xx outside it.

## Code quality and readability

### SearchBox does too many jobs

`frontend/src/components/SearchBox.tsx` is one 190-line component: debounce, `/` to focus, query, grouping, keyboard movement, combobox ARIA, mouse picking, and the empty state. The helper hooks at the top (`useDebounced`, `useSlashToFocus`) are the right idea. The component itself still owns every later step.

`STANDARDS.md`: favor short functions with one purpose; make code readable so that only very short comments are needed.

A results panel that takes `groups`, `selected`, and `onPick` would leave `SearchBox` as the input, the open/close state, and the keyboard. The current file is followable, but every later change to search has to be made in that one function.

`const active = options[selected] as Option | undefined` is an assertion the types do not need. `options[selected]` is already `Option | undefined`.

### UserMenu is a second all-in-one widget

`frontend/src/components/UserMenu.tsx` mixes outside-click dismiss, initial focus, arrow-key movement, theme radios, and sign-out. `useDismissOutside` is extracted. The rest lives in the component. The ARIA menu pattern is implemented with care, and the tests cover keyboard use. The file is still harder to scan than `auth.py` or `search.py`.

`useDismissOutside(open, () => setOpen(false), root)` passes a new close function every render, so the effect resubscribes on each open render. A `useCallback` would make that effect’s dependencies honest.

### `_top` depends on column order

```23:26:backend/routers/search.py
def _top(conn: Connection, stmt: Select, order_by: ColumnElement) -> list[dict]:
    return [
        dict(r) for r in conn.execute(stmt.order_by(order_by, stmt.selected_columns[0]).limit(PER_GROUP)).mappings()
    ]
```

The tie-break is “whatever the first selected column is.” Today that is `id` in all three queries. The name `_top` does not say that, and a later change to the select list would silently change the order. Ordering by an explicit id column would read as the rule in `search.md` and in `test_equal_names_are_ordered_by_id`.

`STANDARDS.md`: be thoughtful about naming so that code is expressive and easy to read.

### Two `.env` readers that do not agree

The backend and the npm scripts each parse `.env`:

- `backend/config.py` `read_env_file`: strips any mix of `"` and `'` from both ends (`value.strip("\"'")`).
- `scripts/env.mjs` `parseEnv`: removes a matching pair of quotes.

`npm run dev` decides what is missing with the script parser. The API then loads settings with the Python one. A quoted value can be accepted by one and altered by the other. One shared rule, even if it stays two small functions, would be easier to trust. The Python version is also the harder of the two to read.

### Returning stored user columns forces every PUT test to strip them

Record reads return the full row, including `created_by_id`, `updated_by_id`, and `updated_by_email`. Writes refuse those keys with 422. Tests that PUT a GET body now go through `editable()` in `conftest.py`. That helper is clear, but it exists because the read shape is not a write shape.

The frontend already sends `*Input` objects, so the app is fine. A read model that exposed `created_by_email` and `created_at` (what the spec’s API table lists) would make the round trip in tests match what a form sends.

### Some tests are tied to internals

`STANDARDS.md`: avoid brittle tests that are tied to implementation specifics.

- `backend/tests/test_auth.py` walks routes with `route.effective_route_contexts()`. That is a FastAPI internal. A new router shape can break the walk even when every route still requires a token. The test’s intent (a new route cannot be forgotten) is good; the walker is the fragile part.
- `e2e/fixtures.ts` `themeRadio` and `signOutItem` accept both the menu roles and the old radio/button roles. `ThemeToggle` is gone, so the fallback is leftover.
- End-to-end sign-in writes `sb-e2e-project-auth-token` by hand. That key is supabase-js’s storage format, derived from the dummy host. It works, and the comments explain why. It will break if the client changes how it names the session.

The rest of the new tests are in good shape: names describe behavior, fixtures stay small, and auth tests generate one EC key per session as the plan asked.

### `SearchBox` live text does not match the dropdown

When nothing matches, the dropdown says `No results for “zzz”` (R73). The live region says `No results`. R76 asks the screen reader to hear the number of results. The empty case is a different sentence in two places, and the test locks in the shorter one.

### Timeline “Added by” does not follow the design line

R70 is met: each timeline entry shows who added it. The design in `accounts.md` is more specific: the email sits in muted text after the time, as in `Yesterday, 14:20 · sam@example.com`. `Timeline.tsx` puts the time and the email on two lines in `.side-col`. That is a look-and-readability miss against the spec’s screen design, not a missing feature.

## Bugs

Apart from the two Important items:

- `RequireSignIn` returns `null` while the session is loading. The page is blank until `getSession` finishes. Not a wrong screen, but a flash of nothing on every load.
- `SignIn` `submit` sets `busy` and does not use `try`/`finally`. If `signInWithPassword` threw, the button would stay disabled. supabase-js usually returns `{ error }` instead. Worth a `finally` anyway.
- `AuthProvider` treats a session with no email as signed out and clears the query cache. That matches the backend, which also requires an email on the token. Fine.

Auth itself looks solid. Missing, malformed, expired, wrong-audience, and wrong-issuer tokens become 401. `PyJWKClientError` is a `PyJWTError`, so a JWKS fetch failure also becomes 401 rather than 500. The test-only `test:<email>` token is accepted only when `ACCOUNTABLE_TEST_AUTH=1`, `ACCOUNTABLE_DB` is set, and `DATABASE_URL` is not. Health stays open. Every other `/api` route is registered with `current_user`.

Who-added stamping is consistent: create sets both creator and updater, updates and stage moves set the updater, and the seed leaves the columns empty. Bodies that name those columns are refused.

Search matching, escaping of `%`, `_`, and `\`, the five-per-group cap, and the 2-to-200 character window match the plan and have tests.

## Security

No secrets in git. `.env.example` has empty values. The browser is given only `SUPABASE_URL` and the publishable key, at build time. `DATABASE_URL` stays on the server.

The user comes from the token (decision 14). Write bodies cannot set who-added columns.

Host checks still refuse unknown hosts. `ALLOWED_HOSTS` must be one hostname; `*` and lists are refused at startup.

The reset route and the test token stay behind their flags. Serving the built frontend checks `is_relative_to` the dist directory, and unknown `/api` paths stay JSON 404s.

`client.ts` signs out locally on 401, and `AuthProvider` clears TanStack Query, so the next person does not see the previous cache (R68).

One operational trap: on Render, a missing `ALLOWED_HOSTS` still lets the process start, but the health check’s Host header is then refused with 400. The deploy fails closed, which is safe, and harder to diagnose than a startup error that names the setting.

## Spec and plan

The spec split and the area files describe sign-in, search, the menu, System theme, Postgres, and Render. `docs/spec.md` matches that summary.

The plan’s parts show up in the tree: `auth.py`, `search.py`, `SearchBox`, `TopBar`, `UserMenu`, the three approved dependencies, and tests that never call Supabase.

Gaps:

- Finding 1 and finding 2 above.
- The timeline email layout in finding under quality.
- `docs/changes/multi-user/plan.md` still says “Nothing here is built yet.”
- `docs/STATUS.md` still says the three phases are “not committed,” and the working tree is clean at `3f9bfbb`.

Hand checks the plan listed are still open: a real Supabase project (asymmetric JWT key, migrations on Postgres), a Render deploy, and `ui-check` with the menu and search open. Unit tests only compile Postgres SQL offline.

## Not in the spec

- Sign-in shows `Can't reach the sign-in service. Try again in a moment.` when Supabase cannot be reached. R62 only names the wrong-password message. Either add the unreachable message to `accounts.md`, or drop it.
- Record JSON includes `created_by_id`, `updated_by_id`, and `updated_by_email`. The accounts API table only promises `created_by_email` and `created_at`. R71 says last-changed is stored and not shown; the UI keeps that promise. The extra JSON is still undescribed.
- 401 responses add `WWW-Authenticate: Bearer`. Harmless, and not in the spec.

## What already reads well

- `backend/auth.py`: small functions, a clear `User`, and a verifier that tests can point at a local key.
- `backend/routers/search.py`: one contains-query, three group functions, a short route. `_contains` documents why it does not use `ILIKE`.
- `backend/queries.py` `created_by` / `updated_by`: the stamp is in one place, and the routers stay about HTTP.
- `frontend/src/auth/initials.ts` and `AddedBy.tsx`: tiny, named after the spec, easy to test.
- Theme code now has Light, Dark, and System in one module, and sign-out leaves the stored choice alone.
- Forms send only input fields, so the 422 on echoed user columns does not hit the real UI.

## Nits

At most five, as `docs/REVIEW.md` asks. Style and naming only.

1. `SearchBox` placeholder is `Search`; the accessible name is the longer R72 label. Fine for sighted use; the visible hint could match the label.
2. `SignIn` always mounts an empty `role="alert"` paragraph. A live error region that appears only when there is a message is quieter.
3. `e2e/search.spec.ts` opens the deal at `/deals/11` by seed id. The other search cases match by name. The id makes the test depend on seed order.
4. `read_env_file` uses `removeprefix("export ")` after `strip()`. A line with extra spaces around `export` is handled in the script parser and skipped or misread in Python.
5. `docs/STATUS.md` “Worth a look” already lists the Postgres id range and the unreachable-sign-in message. Those belong in this review as findings, and the status note can go once they are handled.
