# Deployment and settings

Part of the Accountable spec. The overview and index are in `docs/spec.md`. This file covers where Accountable runs, its settings, and where its data lives.

## Decisions

16. **Postgres on Supabase, SQLite in the tests.** The live data is in Postgres on Supabase, through SQLAlchemy Core. The unit and end-to-end tests keep using their own SQLite files, so they need no internet and never touch Supabase. Code that must work on both, such as search, is written to behave the same on each.
17. **One web service on Render.** FastAPI serves the built frontend and the API from the same address, so the browser needs no CORS headers. The app runs on Render's free plan, which stops the service when it is idle, so the first visit after a quiet spell takes longer to load.

## Requirements

### Settings and hosting

- **R77** The settings are `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, read from the environment, which locally comes from the git-ignored `.env`. `.env.example` lists them with no values. The app won't start without them, and says which are missing. The tests set their own values and never read `.env`.
- **R78** Accountable needs an internet connection to use, to reach Supabase. The tests, `npm run check` and the pre-commit hooks still run without one and never touch Supabase, with or without the settings in `.env`.
- **R79** `npm run build` makes the frontend, and the backend serves it for every path that isn't under `/api`, so a reload on any page works. Alembic migrations run every time the app starts, on Postgres as on SQLite.
- **R80** A `render.yaml` describes the one web service: how it builds, how it starts and its health check, `GET /api/health`. The Supabase settings and `ALLOWED_HOSTS` are marked as entered in Render, and no value is written in the file. The service answers at its onrender.com address.
- **R81** The first start against an empty database fills it with the sample data (R46), as before. `npm run seed` resets only the local SQLite file, and refuses when `DATABASE_URL` is set to anything else, so it can't wipe what the team has entered.
- **R82** The built app can be run on this computer the way Render runs it: one process serving the frontend and the API, signed in against Supabase.

## Design

### Architecture

```
browser ──> FastAPI (backend/): the built frontend and /api ──> Postgres on Supabase
   └──> Supabase Auth: sign-in only, with the publishable key
```

In development, the browser goes to the Vite dev server, which passes `/api` to FastAPI as before.
