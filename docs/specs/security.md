# Security

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Requirements

### Security

- **R52** The API and the app listen on 127.0.0.1 only, and the API answers only requests addressed to `127.0.0.1` or `localhost`. Any other host gets a 400, so a website can't reach it by pointing its own name at this computer.
- **R53** No CORS headers: only the app itself, through the Vite proxy, can call the API from a browser.
- **R54** Every input has a size limit: request bodies 64 KB, names 200 characters, notes and descriptions 10,000, values up to $1,000,000,000, ids up to 2^53. Anything outside gets a 4xx with a clear message, never a 500.
- **R55** Text entered by the user is always shown as text, never as HTML.
- **R56** The route that resets the data for end-to-end tests exists only when those tests turn it on (`ACCOUNTABLE_TEST_RESET=1`). Otherwise it is a 404.
