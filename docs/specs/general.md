# General

Part of the Accountable spec. The overview and index are in `docs/spec.md`. This file covers what is shared across the product: the app, the tables, the architecture, the shared screens and the tests.

## Decisions

Decisions about the product's behavior and look. The requirements cite them by number. Changing one means changing the requirements that cite it. The decisions are in the area files they belong to, and the numbers are the same everywhere: 1, 9 and 10 here, 2, 7 and 8 in `deals.md`, 3 in `sample-data.md`, 4 in `pipeline.md`, 5 in `dashboard.md`, 6 in `activities.md`, 11 and 12 in `dark-mode.md`, 13 to 15 in `accounts.md`, and 16 and 17 in `deployment.md`.

1. **Fonts bundled.** The brand's fonts come from Google Fonts. They are bundled with the npm packages `@fontsource/instrument-sans`, `@fontsource/instrument-serif` and `@fontsource/jetbrains-mono`, so the app never loads a font from another site at run time. (The app itself now needs the internet, for Supabase: R78.)
9. **"One command" still needs tools installed.** `npm run dev` only works once Node.js and uv are installed, `npm install` has run and `.env` holds the Supabase settings (R77). `docs/STATUS.md` gives the steps for installing them once. After that, the one command does everything, including `uv sync` and running the migrations.
10. **How money is shown.** The brand says money is always shown with its currency. Accountable is in US dollars only, so `$` is the currency marker, as in `$48,500`. Charts and summary tiles may shorten to `$1.2M`. If more currencies come later, the format changes to `USD 48,500`.

## Requirements

Numbered so plans and tests can point to them. Numbers are never reused: a new requirement takes the next free number, and a removed one leaves a gap. "Open" means a deal at New, Qualified, Proposal or Negotiation. "Late" means an open deal whose expected close date is before today. "Expected revenue" is the sum of each deal's value times its probability of close.

### General

- **R1** One app for a small team, with a sidebar holding the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline, and a top bar with search and the user menu (R67, R72). The Dashboard is the landing page. Everyone signs in first (R62).
- **R2** Every change is saved to the database at once and is still there after a browser refresh, an app restart or a redeploy, and every signed-in person sees it.
- **R3** `npm run dev` starts the backend and frontend together, runs the migrations, seeds the database if it is empty (no rows in any table), and prints the address to open. `npm run seed` resets the local database to the sample data (R81). `npm test` runs every test.
- **R4** Fonts and libraries are bundled, so the app loads nothing from other sites apart from talking to Supabase (R78).
- **R5** Laid out for a screen at least 1280 pixels wide, in light and in dark mode. It stays usable down to 1024 pixels.
- **R6** No errors or warnings in the browser's console during normal use.

### Tables

- **R7** The Organizations, Contacts and Deals tables each have a search box that matches any text column, ignoring case, as the user types.
- **R8** Clicking a column heading sorts by that column. Clicking again reverses the order. An arrow shows the current sort.
- **R9** Each table has an "Add" button that opens a form in a side panel. Each row has Edit and Delete. Clicking a row opens the record's page.
- **R10** Required fields are checked before saving, with the problem shown beside the field. The backend checks the same rules and rejects bad data with a clear message.

## Design

### Architecture

```
browser ──> Vite dev server (frontend/, React)  ──/api──>  FastAPI (backend/)  ──>  Postgres on Supabase
```

In production there is no Vite: FastAPI serves the built frontend and the API from one address on Render (`deployment.md`). The browser signs in with Supabase Auth and sends its token with every API call (`accounts.md`).

- The frontend calls the backend's JSON API under `/api`, which Vite passes through to FastAPI in development.
- The data lives in Postgres on Supabase, at `DATABASE_URL`. The tests use their own SQLite files, so they never touch Supabase (decision 16). `data/accountable.db` is the local SQLite file that `npm run seed` resets (R81), and git ignores it.
- Alembic migrations run every time the app starts.
- The backend checks the sign-in token on every request and takes the user from it (R65, decision 14).
- Every dashboard figure and table count is worked out by the backend from the database. The frontend does no sums of its own, except to update the board's totals at once while a move is being saved (R31).

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Fetching and caching data, optimistic updates | TanStack Query |
| Tables: sorting, search | TanStack Table |
| Charts | Recharts |
| Drag and drop on the board | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and checks | React Hook Form with Zod |
| Side panel and dialogs | Radix UI Dialog |
| Dates | date-fns |
| Fonts | Fontsource packages (decision 1) |
| Icons | Lucide |
| API and checks | FastAPI with Pydantic |
| Database | SQLAlchemy Core, with Alembic for migrations, on Postgres (Supabase) and in the tests SQLite |
| Sign-in | Supabase Auth (email and password), checked by the backend |
| Running both at once | concurrently |

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer. Organizations, contacts, deals and activities also hold who added and last changed them (`accounts.md`).

The tables are described in the area files: `organizations.md`, `contacts.md`, `deals.md` and `activities.md`.

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET /health` | Answers `{ "status": "ok" }` once the app is up. The only route that needs no sign-in (R65). |

The other areas add `GET /search` (`search.md`).

The rest of the API is in the area files. The rules (R14, R19, R23, R25 to R27, R50) live in the backend, so the board, the forms and the tests all get the same behavior.

### Chosen look

Three mockups are in `docs/mockups/`: A Ledger, B Briefing and C Flow, each with a dashboard and a pipeline, all on the same sample data. Accountable follows **A Ledger for the shell and the dashboard, and B Briefing for the pipeline's columns and cards** (`a-ledger-dashboard.png` and `b-briefing-pipeline.png`).

Why:

- **A's dashboard is the quickest to scan every day.** An even grid, the four figures first, then the charts, the funnel and the to-do lists, with nothing to learn. B's summary sentence and C's pipeline strip looked good, but they put one view of the figures ahead of the others.
- **A's white sidebar** keeps all five sections in view and names them in full, which C's narrow rail could not ("Orgs").
- **B's pipeline makes the stages easiest to tell apart while dragging.** Column headers filled with the stage color, the value first and largest on each card, and a probability bar that fills as the deal moves on, make the board readable at a glance.

Not taken: B's Midnight band and summary sentence, C's icon rail, pipeline strip and follow-up timeline. They can come back later as dashboard options.

The screens below describe the look. Where a mockup and this text disagree, this text wins: for example, the dashboard lists every open follow-up and 10 recent activities, where the mockup shows 6 of each.

### Screens

**Shell.** A white sidebar on the `#F0F4F5` page: the Accountable name in Instrument Sans with a short Instrument Serif tagline, "Sales, kept honest", then the five sections with Lucide icons (Pipeline uses the kanban icon). Above the page, a top bar holds the search box on the left and the user menu on the right, with the theme choice in the menu (`accounts.md`, `search.md`, `dark-mode.md`). The current section has a soft Sea Green background and a darkened Sea Green label. Each page opens with a heading and its main action on the right, as a Sea Green button with Midnight text.

**Panels.** White in light mode and black in dark mode, rounded (12 px), no outline. In light mode a faint shadow lifts them from the page. In dark mode the black fill against the `#04232E` page does that, and shadows are only used where something floats, such as a dragged card, a dialog, the side panel or a chart tooltip. There they come with a faint teal ring, since a shadow can't be seen on black. No border on one edge and no line across the top of the page. Gradients only, if at all, as a soft fill under the line chart.

**Tables.** In a white panel, with the search box and the status or stage filter at the top. Rows are 44 px high with a light hover color. Long names are cut short with an ellipsis rather than widening the table. Numbers, money and dates are in JetBrains Mono, right-aligned. Status labels: lead in Cerulean, qualified in Marigold, customer in Sea Green, each as a pale fill with darkened text. Stage labels use the stage colors (decision 2).

**Forms.** A side panel that slides in from the right, 480 px wide, with Save and Cancel at the bottom. Labels above fields. Errors in Raspberry below the field, including errors the server sends back for a field. The contact and deal forms wait until their lists of organizations and contacts have loaded before they show.

**Confirm dialogs.** A centered dialog naming the record, saying exactly what will happen to the linked records in a short list, with a Raspberry "Delete" button and a plain "Cancel". When a delete isn't allowed, the dialog says why and only offers "OK". When a dialog or panel closes, focus goes back to the control that opened it.

**Record pages.** Details in a panel on the left (about a third of the width) and the linked records and timeline on the right. Timeline entries show an icon for the type, the description, when it happened in plain words ("Yesterday, 14:20"), and any follow-up with its due date. Stage changes are shown smaller, in Midnight at reduced weight, with the two stage labels.

**Dates.** Short dates read "Dec 9", and add the year only when the date is more than about ten months from today.

**Text.** Short labels in plain business English: "Add contact", "Log activity", "Delete deal". Empty states say what's missing and offer the action, such as "No deals yet. Add deal". No exclamation marks.

**Accessibility.** Text meets WCAG AA contrast on its background: Sea Green and Marigold are darkened for text and labels, and used at full strength only as fills behind Midnight text. Muted text is dark enough to pass too. In dark mode the same rules hold on the dark surfaces: ink, muted text, labels, chart text and the Delete button are checked against black and against the page color, and the accents are lightened where they fail (decision 12). The one known exception is white text on the Cerulean and Raspberry column headers, which the brand gives as is (see `docs/STATUS.md`), in both modes. Every control can be reached by keyboard, with a visible focus ring drawn as an outline. Color is never the only signal: late deals also carry the word "Late", and stages also carry their names.

## Testing

`npm test` runs every suite below and fails if any test fails.

- **Backend (pytest):** each rule in R14, R19, R23, R25 to R27 and R50; the dashboard's figures against a small known data set; the funnel (decision 5); the seed's guarantees in R46 to R48; card positions after moves (R30); the security rules in R52 to R56; a restart keeps the data (R2, R3); a missing or invalid token gets a 401 on every route but health (R65); the user is taken from the token and can't be set from a body (R69); the top-bar search (R73 to R75); the settings check (R77).
- **Frontend (Vitest):** money and date formats, the late rule, the board's optimistic totals (R31), the status filter and search together (R17), the deal form's stage and probability (R25).
- **End to end (Playwright with installed Chrome):** start on the dashboard with sample data (R1, R46); add, search, sort, edit and delete in each table, then refresh (R2, R7 to R23); filter contacts (R17); drag a card to another stage and within a column, by mouse and by keyboard, then refresh (R28 to R33); log an activity with a follow-up and mark it done (R34 to R37); win a deal and check the dashboard (R38 to R45). Each test fails on any console error (R6).
- **Sign-in and search:** Vitest checks of the sign-in screen, the initials (R67) and the search dropdown's keyboard use (R76). End-to-end tests with the test-only sign-in (R83): signed out shows the sign-in screen on every page (R62), signing in and out, "Added by" on a new record (R70), and finding an organization, a contact and a deal by part of a name in any case (R74, R75).
- **Light and dark mode:** a Vitest check that every text and surface token pairing meets AA in both modes, and that the stored choice (light, dark or system) is read, ignored when invalid, and written when chosen in the menu, and that System follows the device (R58, R60). An end-to-end test that starts in light mode, chooses dark in the menu, sees the change on another page, reloads and is still dark, then switches back (R57 to R59).
- **Speed and isolation:** every unit test runs in under a second, and no test or check contacts Supabase (R78).
- **By eye:** before a change is called done, every screen it touches is opened in Chrome, signed in through the test-only sign-in (R83) and used end to end, the way a salesperson would, with screenshots checked against this spec and an empty console. For dark mode, that means every screen in both modes, with the dashboard and pipeline screenshots in both kept in the change's folder.
