This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`. TypeScript stays on 6.0 until typescript-eslint supports TypeScript 7, the Go compiler
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in and, when `DATABASE_URL` is set, the Postgres database; without it the app uses the local SQLite file. The app is deployed to Render (`render.yaml`), where one process serves the API and the built frontend.

Three dependencies came with sign-in, each approved in the plan of the `multi-user` change:

- `psycopg[binary]` (backend): the Postgres driver SQLAlchemy uses to reach Supabase.
- `PyJWT[crypto]` (backend): checks Supabase's token on every request against the key published at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, so no secret is held.
- `@supabase/supabase-js` (frontend): sign-in, the stored session and token refresh.

Settings (`.env.example` lists them): `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `ALLOWED_HOSTS`. The backend refuses to start without the first three unless `ACCOUNTABLE_DB` is set, which tests, e2e and `npm run seed` use. The frontend reads the Supabase URL and key at build time.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

End-to-end tests sign in with a test-only token (`ACCOUNTABLE_TEST_AUTH=1`, SQLite only) and never reach Supabase.

The tests use a database of their own, so running them never changes your data.
