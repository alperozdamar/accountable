# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. It is the reference for the product. Every change updates it at the Design stage, so that it describes the product as it will be once that change merges. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## Problem

A small B2B software business, selling software subscriptions and services to other companies, keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it.** One salesperson at a small B2B software company, using Accountable on their own computer every day. No other systems are involved.

**Light and dark.** Accountable has a light mode, the default, and a dark mode. A toggle in the sidebar switches between them on every page, and the app remembers the choice.

**Five sections.** The Dashboard shows how sales are going at a glance. Organizations, Contacts and Deals are searchable tables of the companies, people and potential sales. The Pipeline shows the deals as cards on a board, one column per stage. Notes, calls and emails, with follow-ups, are logged on contacts and deals. The requirements below say exactly what each one does.

**How it runs.**

- One documented command starts it on Mac, Linux and Windows, and it needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.

**Not in the product yet:** sign-in, user accounts or several people sharing the same data, and a record of who did what; making it available beyond the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. Each of these would be a change of its own.

## Decisions

Decisions about the product's behavior and look. The requirements cite them by number. Changing one means changing the requirements that cite it.

1. **Fonts with no internet.** The brand's fonts come from Google Fonts, but the app works offline. They are bundled with the npm packages `@fontsource/instrument-sans`, `@fontsource/instrument-serif` and `@fontsource/jetbrains-mono`, so the app never loads anything from the internet at run time.
2. **Six stages, five brand colors.** The brand gives five colors in a set order, but the pipeline has six stages, and Won and Lost need to read as good and bad. New is Sea Mist, Qualified Cerulean, Proposal Marigold, Negotiation Coral, Won Sea Green and Lost Raspberry. This breaks the brand's order for side-by-side items, in favor of colors that mean something.
3. **Sample data stays current.** The seed builds every date relative to the day it runs, so a fresh database or `npm run seed` always shows the past 12 months, deals closing soon, and follow-ups due soon and overdue.
4. **Won and Lost columns stay short.** The Won and Lost columns show deals closed in the last 90 days, and say how many older ones there are, with a link to the Deals table filtered to that stage. Their totals count only the deals shown. Open columns show every deal.
5. **What "reaches each stage" means for the funnel.** The funnel counts each deal at its current stage and every open stage before it. So a deal in Negotiation also counts in New, Qualified and Proposal, and a Won deal counts in every open stage. Lost deals are left out, because the app doesn't record how far they got. The funnel shows both the number of deals and their value at each stage.
6. **Stage changes in the timeline.** "Moved from Proposal to Negotiation" is stored as an activity of a fourth, system type, `stage_change`. It is never offered in the activity form and can't be edited or deleted. When its deal is deleted it is kept with no deal, like any other activity, and shows in recent activity as "Moved from Proposal to Negotiation (deleted deal: Name)", using the deal name stored on the entry.
7. **A hand-set probability and a stage change in the same save.** When a deal's form changes the stage and leaves the probability as it was, the deal takes the new stage's usual probability. If the same save also changes the probability, that value is kept.
8. **Leaving Won or Lost.** When a deal moves back to an open stage, its close date stays as it was, and the salesperson can edit it. The deal shows as late if that date has passed.
9. **"One command" still needs tools installed.** `npm run dev` only works once Node.js and uv are installed and `npm install` has run. `docs/STATUS.md` gives the steps for installing them once. After that, the one command does everything, including `uv sync` and creating the database.
10. **How money is shown.** The brand says money is always shown with its currency. Accountable is in US dollars only, so `$` is the currency marker, as in `$48,500`. Charts and summary tiles may shorten to `$1.2M`. If more currencies come later, the format changes to `USD 48,500`.
11. **The mode is the user's choice, kept in the browser.** Light is the default. The choice lives in the browser's local storage, not the database, because it belongs to the browser and not to the data. It is applied before the first paint, so a reload never flashes the wrong mode. The device's own dark mode setting is ignored. If the stored value is missing or not one of the two modes, the app shows light.
12. **Dark mode uses the brand's dark surfaces.** The page is `#04232E`, panels and cards are black, and ink is Sea Mist `#CDD8DB`. Panels have no outline, as in light mode, so the page and the panels are told apart by their fill alone. Sea Green and Marigold are used at full strength for small text on dark, since they pass there. Cerulean and Raspberry are lightened to pass AA, and Coral is used as is. Stage and status fills keep the brand's colors and text colors, so a stage looks the same in both modes. Pale fills behind darkened text become deep tints behind lightened text.

## Requirements

Numbered so plans and tests can point to them. Numbers are never reused: a new requirement takes the next free number, and a removed one leaves a gap. "Open" means a deal at New, Qualified, Proposal or Negotiation. "Late" means an open deal whose expected close date is before today. "Expected revenue" is the sum of each deal's value times its probability of close.

### General

- **R1** One app with a sidebar holding the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The Dashboard is the landing page.
- **R2** Every change is saved to the database at once and is still there after a browser refresh or an app restart.
- **R3** `npm run dev` starts the backend and frontend together, creates and seeds the database if it is empty (no rows in any table), and prints the address to open. `npm run seed` resets the database to the sample data. `npm test` runs every test.
- **R4** The app needs no internet connection to run: fonts and libraries are bundled.
- **R5** Laid out for a screen at least 1280 pixels wide, in light and in dark mode. It stays usable down to 1024 pixels.
- **R6** No errors or warnings in the browser's console during normal use.

### Tables

- **R7** The Organizations, Contacts and Deals tables each have a search box that matches any text column, ignoring case, as the user types.
- **R8** Clicking a column heading sorts by that column. Clicking again reverses the order. An arrow shows the current sort.
- **R9** Each table has an "Add" button that opens a form in a side panel. Each row has Edit and Delete. Clicking a row opens the record's page.
- **R10** Required fields are checked before saving, with the problem shown beside the field. The backend checks the same rules and rejects bad data with a clear message.

### Organizations

- **R11** Fields: name (required, unique ignoring case, including non-English letters), website, industry (chosen from a fixed list), notes.
- **R12** Table columns: name, industry, website, number of contacts, number of open deals, open pipeline value.
- **R13** The organization's page shows its details, its contacts and its deals, each in a small table that links to the record.
- **R14** An organization with contacts can't be deleted. The Delete button still asks, and the message says how many contacts it has and that they must be moved or deleted first. Without contacts, deleting asks first, says how many deals will be kept with no organization, and then deletes it.

### Contacts

- **R15** Fields: first name and last name (both required), email, phone, job title, organization (required), status (lead, qualified or customer; new contacts start as lead).
- **R16** Table columns: name, organization, job title, email, phone, status. Status shows as a colored label.
- **R17** A status filter above the table: All, Leads, Qualified and Customers, each with its count. It works together with the search.
- **R18** The contact's page shows their details, a link to their organization, their deals, and a timeline of their activities, newest first.
- **R19** Deleting a contact asks first, saying how many deals will be kept with no main contact and how many activities with no contact.
- **R50** When a contact moves to another organization, deals at their old organization lose them as main contact, so those deals stay valid and editable. Deals with no organization keep them. Their activities stay linked to them.

### Deals

- **R20** Fields: name (required), organization, main contact (only contacts at the chosen organization are offered, if one is chosen), stage, value in US dollars (required, zero or more, whole dollars), probability of close (0 to 100), expected close date (required).
- **R21** Table columns: name, organization, contact, stage, value, probability, expected revenue, close date. A late deal's close date shows in Raspberry with a "Late" label.
- **R49** A stage filter above the Deals table: All and each of the six stages, each with its count. It works together with the search, and is kept in the address (`/deals?stage=won`), which is how the pipeline's "See in Deals" link opens it.
- **R22** The deal's page shows its details, links to its organization and contact, and its timeline, newest first, including stage changes.
- **R23** Deleting a deal asks first, saying how many activities will be kept with no deal.

### Stages, probability and close dates

- **R24** Each stage's usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%.
- **R25** When a deal's stage changes, from the board or the form, it takes the new stage's usual probability, unless the same form save also changed the probability (decision 7).
- **R26** When a deal moves to Won or Lost, its close date becomes today. It can be edited afterwards. Moving back to an open stage leaves the date alone (decision 8).
- **R27** Every stage change adds a `stage_change` entry, such as "Moved from Proposal to Negotiation", to the deal's timeline and the dashboard's recent activity. It can't be edited or deleted. A new deal doesn't get one.

### Pipeline

- **R28** One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. Won and Lost show deals closed in the last 90 days, plus a count of older ones and a link to them (decision 4).
- **R29** Each card shows the deal's name, organization, value, probability and close date. A late card is marked in Raspberry and labeled "Late". Clicking a card opens the deal.
- **R30** Dragging a card to another column changes its stage, following R25 to R27. Dragging within a column, or to any position in another column, sets its place. Its place is saved and kept after a refresh.
- **R31** The board's header shows the total value and expected revenue of all open deals, and the number of late deals. Each column's header shows its number of deals, total value and expected revenue. All of them update the moment a card is dropped, before the server replies. If the server rejects the move, the card goes back and a message says why.
- **R32** Each column has an "Add deal" button that opens the deal form with that stage already chosen. The new deal goes to the top of the column.
- **R33** Dragging also works from the keyboard: Space picks a card up, the arrow keys move it within its column and across columns, Space drops it and Escape cancels. A screen reader hears where the card is as it moves.

### Activities and follow-ups

- **R34** An activity has a type (note, call or email), a description (required), when it happened (date and time, default now), and optionally a follow-up date and whether that follow-up is done.
- **R35** "Log activity" on a contact's or deal's page opens the form already linked to that record. An activity logged on a deal is also linked to the deal's main contact, if it has one, so it appears in both timelines.
- **R36** Activities in a timeline can be edited and deleted. Deleting asks first.
- **R37** A follow-up that isn't done shows on the dashboard: as overdue if its date has passed, or as upcoming if it falls within the next 14 days. A checkbox marks it done, after which it leaves the list. A follow-up also shows its due date in the timeline.

### Dashboard

- **R38** A row of summary tiles: open pipeline (value and count), expected revenue, revenue won this month, and win rate over the last 12 months (Won divided by Won plus Lost, by close date).
- **R39** Line chart: revenue won by month over the last 12 months, ending with the current month, by close date.
- **R40** Bar chart: deals won by month over the same 12 months.
- **R41** Pipeline visual: the funnel, a horizontal bar for each open stage plus Won, showing the number of deals and their value (decision 5), in the stage colors.
- **R42** Open pipeline by stage: value and expected revenue of each open stage, as a stacked bar or a set of tiles.
- **R43** Recent activity: the 10 newest activities of all types, including stage changes, each linking to its contact or deal.
- **R44** Follow-ups: every open follow-up in R37, overdue first, oldest first, then upcoming, soonest first, each with its contact or deal and a "Done" checkbox.
- **R51** Each entry in recent activity and follow-ups also names and links to its organization: the deal's organization if it has a deal with one, otherwise the contact's.
- **R45** Every figure is worked out from the data each time the page loads, so it matches the tables and reflects changes at once.

### Sample data

- **R46** `npm run seed`, and the first start with an empty database, fill it with about 20 organizations in at least 6 industries, 60 contacts at every status, 45 deals at every stage (mostly $5,000 to $250,000), and 150 activities over the past 12 months.
- **R47** Dates are relative to the day the seed runs (decision 3). There are Won and Lost deals in every one of the past 12 months, open deals due in the next three months, at least 4 late deals, at least 5 overdue follow-ups and at least 5 due in the next 14 days.
- **R48** The data is realistic for a B2B software seller: plausible company and person names, job titles such as "VP Operations", deal names such as "200-seat Analytics renewal" (the organization shows beside the name, so it isn't repeated in it), and notes in plain English. Introductions and first calls are only logged on leads and qualified contacts, never on customers. It's fixed, not random, so every reset gives the same data relative to the day it runs.

### Security

- **R52** The API and the app listen on 127.0.0.1 only, and the API answers only requests addressed to `127.0.0.1` or `localhost`. Any other host gets a 400, so a website can't reach it by pointing its own name at this computer.
- **R53** No CORS headers: only the app itself, through the Vite proxy, can call the API from a browser.
- **R54** Every input has a size limit: request bodies 64 KB, names 200 characters, notes and descriptions 10,000, values up to $1,000,000,000, ids up to 2^53. Anything outside gets a 4xx with a clear message, never a 500.
- **R55** Text entered by the user is always shown as text, never as HTML.
- **R56** The route that resets the data for end-to-end tests exists only when those tests turn it on (`ACCOUNTABLE_TEST_RESET=1`). Otherwise it is a 404.

### Dark mode

- **R57** A toggle in the sidebar's footer switches between light and dark mode. It is on every page, can be reached and used by keyboard, and its label or tooltip says which mode it will switch to. The switch takes effect at once, without a reload.
- **R58** Light is the default. The choice is kept in the browser and is still there after a reload or a restart (decision 11). On a reload the page never shows the wrong mode first.
- **R59** Every screen follows the mode: the shell, tables, forms, side panel, confirm dialogs, toasts and error messages, record pages, the pipeline, and the dashboard's charts, tooltips and funnel.
- **R60** Text in dark mode meets the same WCAG AA rules as in light mode (see Accessibility), apart from the exception already known. Focus rings stay visible, and color is still never the only signal.
- **R61** Light mode looks the same as it did before dark mode, apart from the toggle.

## Design

### Architecture

```
browser ──> Vite dev server (frontend/, React)  ──/api──>  FastAPI (backend/)  ──>  SQLite file (data/accountable.db)
```

- The frontend calls the backend's JSON API under `/api`, which Vite passes through to FastAPI in development.
- The database file lives at `data/accountable.db`, which git ignores. The tests use their own file, set by the `ACCOUNTABLE_DB` environment variable.
- Alembic migrations run every time the app starts.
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
| Database | SQLAlchemy Core, with Alembic for migrations |
| Running both at once | concurrently |

### Colors and modes

Every color the app uses is a token, defined once per mode in `frontend/src/styles/tokens.css`: the light values on `:root`, and the dark values under a `data-theme="dark"` attribute on the page's root element. Components, charts and dialogs read the tokens and never hold a color value of their own, so adding a mode or changing a color is a change in one file. The toggle sets that attribute and writes the choice to local storage, and a small script in `index.html` sets it before the app loads (decision 11). No library is added.

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer.

| Table | Columns |
|---|---|
| `organizations` | `name` (unique, ignoring case), `website`, `industry`, `notes` |
| `contacts` | `first_name`, `last_name`, `email`, `phone`, `job_title`, `organization_id` (required; the database refuses to delete an organization that has contacts), `status` (`lead`, `qualified`, `customer`) |
| `deals` | `name`, `organization_id` (optional; set to empty when the organization is deleted), `contact_id` (optional; set to empty when the contact is deleted), `stage`, `value`, `probability`, `close_date`, `position` (its place in its column) |
| `activities` | `type` (`note`, `call`, `email`, `stage_change`), `description`, `occurred_at`, `contact_id` and `deal_id` (both optional; set to empty when the record is deleted), `deal_name` (kept for stage changes, decision 6), `follow_up_date`, `follow_up_done` |

`position` is a number, and a dropped card takes a value between its new neighbors', so a move only changes the card that moved. When two neighbors get too close, the backend renumbers that column.

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | List with counts, add, read with contacts and deals, edit, delete. Delete answers 409 if it has contacts. A duplicate name answers 409. |
| `GET /organizations/{id}/delete-impact` | What a delete would do, for the confirm dialog. Contacts and deals have the same. |
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | As above. The list takes a `status` filter. Read includes deals and timeline. Edit applies R50. |
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | As above. Read includes the timeline. The list takes a `stage` filter. A main contact who doesn't work at the deal's organization answers 422. |
| `POST /deals/{id}/move` | Body: `stage` and the ids of the cards above and below. Applies R25 to R27 and returns the updated deal. |
| `GET /pipeline` | Every column's cards in order, with each column's and the board's totals. |
| `GET/POST /activities`, `PUT/DELETE /activities/{id}` | Log, edit and delete activities. Every activity carries its organization (R51). Stage changes answer 409 to edits and deletes. |
| `POST /activities/{id}/done` | Marks a follow-up done or not done. |
| `GET /dashboard` | The tiles, both charts' monthly series, the funnel, open pipeline by stage, recent activity and follow-ups. |
| `GET /health` | Answers `{ "status": "ok" }` once the app is up. |

The rules (R14, R19, R23, R25 to R27, R50) live in the backend, so the board, the forms and the tests all get the same behavior.

### Chosen look

Three mockups are in `docs/mockups/`: A Ledger, B Briefing and C Flow, each with a dashboard and a pipeline, all on the same sample data. Accountable follows **A Ledger for the shell and the dashboard, and B Briefing for the pipeline's columns and cards** (`a-ledger-dashboard.png` and `b-briefing-pipeline.png`).

Why:

- **A's dashboard is the quickest to scan every day.** An even grid, the four figures first, then the charts, the funnel and the to-do lists, with nothing to learn. B's summary sentence and C's pipeline strip looked good, but they put one view of the figures ahead of the others.
- **A's white sidebar** keeps all five sections in view and names them in full, which C's narrow rail could not ("Orgs").
- **B's pipeline makes the stages easiest to tell apart while dragging.** Column headers filled with the stage color, the value first and largest on each card, and a probability bar that fills as the deal moves on, make the board readable at a glance.

Not taken: B's Midnight band and summary sentence, C's icon rail, pipeline strip and follow-up timeline. They can come back later as dashboard options.

The screens below describe the look. Where a mockup and this text disagree, this text wins: for example, the dashboard lists every open follow-up and 10 recent activities, where the mockup shows 6 of each.

### Screens

**Shell.** A white sidebar on the `#F0F4F5` page: the Accountable name in Instrument Sans with a short Instrument Serif tagline, "Sales, kept honest", then the five sections with Lucide icons (Pipeline uses the kanban icon). At the foot of the sidebar is the mode toggle: a small button with a Lucide moon icon in light mode and a sun icon in dark mode, labeled "Dark mode" or "Light mode" after the mode it switches to. The current section has a soft Sea Green background and a darkened Sea Green label. Each page opens with a heading and its main action on the right, as a Sea Green button with Midnight text.

**Panels.** White in light mode and black in dark mode, rounded (12 px), no outline. In light mode a faint shadow lifts them from the page. In dark mode the black fill against the `#04232E` page does that, and shadows are only used where something floats, such as a dragged card, a dialog, the side panel or a chart tooltip. There they come with a faint teal ring, since a shadow can't be seen on black. No border on one edge and no line across the top of the page. Gradients only, if at all, as a soft fill under the line chart.

**Tables.** In a white panel, with the search box and the status or stage filter at the top. Rows are 44 px high with a light hover color. Long names are cut short with an ellipsis rather than widening the table. Numbers, money and dates are in JetBrains Mono, right-aligned. Status labels: lead in Cerulean, qualified in Marigold, customer in Sea Green, each as a pale fill with darkened text. Stage labels use the stage colors (decision 2).

**Forms.** A side panel that slides in from the right, 480 px wide, with Save and Cancel at the bottom. Labels above fields. Errors in Raspberry below the field, including errors the server sends back for a field. The contact and deal forms wait until their lists of organizations and contacts have loaded before they show.

**Confirm dialogs.** A centered dialog naming the record, saying exactly what will happen to the linked records in a short list, with a Raspberry "Delete" button and a plain "Cancel". When a delete isn't allowed, the dialog says why and only offers "OK". When a dialog or panel closes, focus goes back to the control that opened it.

**Record pages.** Details in a panel on the left (about a third of the width) and the linked records and timeline on the right. Timeline entries show an icon for the type, the description, when it happened in plain words ("Yesterday, 14:20"), and any follow-up with its due date. Stage changes are shown smaller, in Midnight at reduced weight, with the two stage labels.

**Dark mode.** The same layout in the brand's dark colors (decision 12).
- **Surfaces.** Page `#04232E`, panels, cards, dialogs and the side panel black, the pipeline's column background a shade between the two. Rows hover to a slightly lighter black, and control borders are a muted teal.
- **Text.** Sea Mist for ink, a dimmer Sea Mist for muted text, Sea Green for the current sidebar item, and Raspberry, Marigold and the other accents lightened for small text where they would fail AA. The Sea Green button keeps Midnight text.
- **Labels.** Status and stage labels are a deep tint of their color with lightened text.
- **Pipeline.** Column headers keep their stage colors and text colors, so the stages are as easy to tell apart as in light mode. Cards are black. A late card keeps its Raspberry ring and "Late" label.
- **Charts.** The Sea Green line and Cerulean bars keep their colors. Grid lines and axis text are muted Sea Mist, the tooltip is a black panel with Sea Mist text, and the funnel keeps the stage colors.
- **Dialogs and messages.** Confirm dialogs, the side panel, toasts, field errors and the Delete button follow the same surfaces and lightened accents.

**Dates.** Short dates read "Dec 9", and add the year only when the date is more than about ten months from today.

**Pipeline** (from mockup B, inside A's shell). The page heading sits on the left, and the board's totals on the right: open pipeline, expected revenue and the number of late deals, in JetBrains Mono. Below them are six columns side by side across the full width, on a pale grey-blue column background with a 16 px radius.
- **Column headers** are filled with the stage color. They show the stage name, the count, the total value, and the expected revenue, or "Last 90 days" for Won and Lost. Text is Midnight on Sea Mist, Marigold, Coral and Sea Green, and white on Cerulean and Raspberry, as the brand gives.
- **Cards** are white with a 12 px radius. Each shows the value first and largest in JetBrains Mono, then the deal's name and organization, then a thin probability bar in the stage color, then the probability and the close date. Won and Lost cards show "Closed" and the date, with no bar.
- **A late card** has a pale Raspberry ring and reads "Late, Nov 20" in darkened Raspberry.
- **While dragged,** a card lifts with a shadow and a slight tilt.
- **Each open column** ends with a dashed "Add deal" button. Won and Lost end with "10 older. See in Deals".
- **Long columns** scroll on their own and end in a rounded strip.

**Dashboard.**
1. The four summary tiles across the top, with the main figure large in JetBrains Mono.
2. The line chart, revenue won (Sea Green line, soft fill), beside the bar chart, deals won (Cerulean bars).
3. The funnel, as horizontal bars narrowing from New to Won in the stage colors, with the count and value beside each, next to open pipeline by stage.
4. Follow-ups (overdue labeled in Raspberry) beside recent activity, each entry naming its contact or deal and its organization (R51).

Charts use JetBrains Mono for axis figures, short money labels such as `$120k`, and tooltips that show the exact figure.

**Text.** Short labels in plain business English: "Add contact", "Log activity", "Delete deal". Empty states say what's missing and offer the action, such as "No deals yet. Add deal". No exclamation marks.

**Accessibility.** Text meets WCAG AA contrast on its background: Sea Green and Marigold are darkened for text and labels, and used at full strength only as fills behind Midnight text. Muted text is dark enough to pass too. In dark mode the same rules hold on the dark surfaces: ink, muted text, labels, chart text and the Delete button are checked against black and against the page color, and the accents are lightened where they fail (decision 12). The one known exception is white text on the Cerulean and Raspberry column headers, which the brand gives as is (see `docs/STATUS.md`), in both modes. Every control can be reached by keyboard, with a visible focus ring drawn as an outline. Color is never the only signal: late deals also carry the word "Late", and stages also carry their names.

## Testing

`npm test` runs every suite below and fails if any test fails.

- **Backend (pytest):** each rule in R14, R19, R23, R25 to R27 and R50; the dashboard's figures against a small known data set; the funnel (decision 5); the seed's guarantees in R46 to R48; card positions after moves (R30); the security rules in R52 to R56; a restart keeps the data (R2, R3).
- **Frontend (Vitest):** money and date formats, the late rule, the board's optimistic totals (R31), the status filter and search together (R17), the deal form's stage and probability (R25).
- **End to end (Playwright with installed Chrome):** start on the dashboard with sample data (R1, R46); add, search, sort, edit and delete in each table, then refresh (R2, R7 to R23); filter contacts (R17); drag a card to another stage and within a column, by mouse and by keyboard, then refresh (R28 to R33); log an activity with a follow-up and mark it done (R34 to R37); win a deal and check the dashboard (R38 to R45). Each test fails on any console error (R6).
- **Dark mode:** a Vitest check that every text and surface token pairing meets AA in both modes, and that the stored choice is read, ignored when invalid, and written on toggle (R58, R60). An end-to-end test that starts in light mode, switches to dark, sees the change on another page, reloads and is still dark, then switches back (R57 to R59).
- **By eye:** before a change is called done, every screen it touches is opened in Chrome and used end to end, the way a salesperson would, with screenshots checked against this spec and an empty console. For dark mode, that means every screen in both modes, with the dashboard and pipeline screenshots in both kept in the change's folder.
