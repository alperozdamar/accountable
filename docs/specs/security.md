# Security

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Requirements

### Security

- **R52** Locally, the API and the app listen on 127.0.0.1 only, and the API answers only requests addressed to `127.0.0.1` or `localhost`. Any other host gets a 400, so a website can't reach it by pointing its own name at this computer. On Render, the app listens on all interfaces and also answers the hostname set in the `ALLOWED_HOSTS` setting, entered in Render. Every other host still gets a 400.
- **R53** No CORS headers: FastAPI serves the frontend from the same origin as the API, and in development the Vite proxy does the same, so only the app itself can call the API from a browser.
- **R54** Every input has a size limit: request bodies 64 KB, names 200 characters, notes and descriptions 10,000, values up to $1,000,000,000, ids up to 2^53. Anything outside gets a 4xx with a clear message, never a 500.
- **R55** Text entered by the user is always shown as text, never as HTML.
- **R56** The route that resets the data for end-to-end tests exists only when those tests turn it on (`ACCOUNTABLE_TEST_RESET=1`). Otherwise it is a 404.
- **R83** Every API route checks the sign-in (R65, decisions 13 and 14). The end-to-end tests and the `ui-check` agent sign in with a test-only sign-in that needs no real password and never contacts Supabase. Like the reset route (R56), it exists only when the tests turn it on (`ACCOUNTABLE_TEST_AUTH=1`), is refused when `DATABASE_URL` points at Postgres, and otherwise does not exist: a normal run accepts only Supabase's tokens.
- **R84** The built frontend holds only the Supabase address and the publishable key. The database address, its password and any other key stay in the backend and in `.env` or Render, never in git.
