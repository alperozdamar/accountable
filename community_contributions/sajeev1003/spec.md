# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. It follows `docs/TECH_STACK.md` and Accountable's brand skill. Where it says "the intent", it means `docs/intent.md`.

## Concerns

The project owner has answered each concern, and the rest of the spec follows the answers.

1. **The brand has five colours for six stages.** The brand gives Sea Green, Marigold, Coral, Cerulean and Raspberry, in that order, for things side by side. The pipeline has six stages, and Raspberry is also the alert colour that late deals and overdue follow-ups need. **Decided:**
   - The four open stages take the brand's order: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean.
   - Won is Midnight.
   - Lost is Raspberry, like the late and overdue warnings.
2. **The brand's fonts come from Google Fonts, but the app must work offline after its first run.** **Decided:** install the same three fonts from the `@fontsource` npm packages, which ship the Google Fonts files. They download with everything else on the first run and are served by the app after that. The app never calls Google Fonts.
3. **What happens to the close date when a won or lost deal is reopened** (the intent leaves it to the spec). **Decided:** a reopened deal keeps its close date, the day it was won or lost. It shows as late from the next day until someone sets a new date.
4. **Dragging a card to Won by mistake can't be fully undone by dragging it back.** Two read-only "Moved from…" entries stay in the timeline. The main contact stays a customer, as the intent asks, and the deal keeps the close date it was given when it was won (Concern 3). **Decided:** no undo and no confirmation for the MVP. A message names everything that changed ("Moved to Won. Dana Ruiz is now a customer."), so a mistake is noticed at once. The contact's status and the close date can be put right by editing.
5. **Does an organization's timeline include automatic entries?** The intent says it shows "everything logged on its contacts and deals". **Decided:** yes. It includes their stage changes and status changes too, so it really is "everything that has happened with them".
6. **Timelines follow the current links.** A deal's history appears on whoever is its main contact now, and a contact's history appears on whichever organization they belong to now. If a deal's main contact changes, its history moves to the new contact's timeline. **Decided:** keep it this way, because it is simpler and matches who owns the relationship today.
7. **A deal's main contact should work at the deal's organization.** The intent doesn't say so. **Decided:**
   - The deal form only offers contacts at the chosen organization.
   - The backend checks this when a deal is added, and whenever its organization or main contact is changed.
   - If a contact later moves to another company, their existing deals aren't touched or blocked.

## Other decisions the intent left open

- **Sample business:** we sell and install commercial solar, battery storage, LED lighting and EV charging for other businesses. Deals run from about $8,000 to $350,000, and customers come from many industries.
- **Required fields:**
  - An organization needs a name, unique regardless of upper or lower case.
  - A contact needs a name and an organization.
  - A deal needs a name, an organization, a main contact, a stage, a value and a close date. Its close date defaults to 30 days from today, or to today for a deal added straight into Won or Lost.
  - An activity needs a type, a description and when it happened, which defaults to now.
- **Money:** whole US dollars, from $0 to $100,000,000, always shown with the dollar sign and thousands separators, such as $48,500.
- **Won and Lost probabilities are fixed** at 100% and 0%. The probability field can only be edited on open deals.
- **Dates:** they follow the computer's own clock and time zone, and are shown US style, such as Mar 12, 2026.
- **Dashboard window:** the month-by-month charts cover the last 12 months, this month included. Follow-ups show if they're overdue or due in the next 14 days.
- **Tables:** 25 rows a page, with search matching any text column.
- **New cards land at the top.** A deal that enters a column without being dragged goes to the top of that column. That covers a deal added in the column and one whose stage was changed in its form.
- **The app is only reachable from the computer it runs on.** It listens on 127.0.0.1. The frontend uses port 5173 and the backend port 8000, and `ACCOUNTABLE_WEB_PORT` and `ACCOUNTABLE_API_PORT` change them.
- **Database migrations:** Alembic manages the tables. When the backend starts, it applies any migrations not yet applied, so a later change to the tables never wipes real data (see 2.3).
- **A large data set for checking speed:** `npm run seed -- --large` fills the database with about 250 organizations, 1,000 contacts, 500 deals and 5,000 activities. It asks first, like the normal seed.

## Chosen mockup

The project owner chose **mockup 3, flow-led**: `docs/mockups/mockup-3-flow-led.html`, with its screenshot `mockup-3-flow-led.png` beside it. The dashboard and the pipeline are built to match it, and the by-eye check (criterion 7) compares them with it. Mockups 1 and 2 stay in `docs/mockups/` for reference only.

**Why mockup 3:**
- **The flow band.** It shows at a glance how value moves through the pipeline: how much reaches each stage, the share that carries on, and where deals are lost.
- **The same rail on every screen.** The narrow icon rail never changes, so the app looks the same wherever you are.
- **All six pipeline columns fit.** Won and Lost sit on screen beside the open stages, with no sideways scrolling.
- **Follow-ups are still above the fold.** They sit beside the revenue chart, so what needs doing next shows without scrolling.

**Added at the owner's request:**
- Mockup 2's line under the greeting, saying how many follow-ups are overdue and due today.
- "10 more follow-ups" under the follow-ups, since the panel shows 6 of 16.

**What the choice changes in this spec:**
- **Navigation (2.6):** a narrow icon rail with labels, the same on every screen, replaces the left sidebar.
- **Pipeline columns (2.10):** the six columns share the board's width. They're about 210px each at 1440px and never narrower than 180px, in place of at least 240px with sideways scrolling. Their headers are arrow-shaped blocks in the stage colours, forming one band like the dashboard's.
- **Dashboard (2.7):**
  - The four figures sit in a strip in the header, not in tiles.
  - The sales funnel is drawn as the flow band, which also shows the share carried on and the value lost at each stage.
  - Follow-ups are an agenda showing 6, a mix of overdue, due today and upcoming, with a link to the rest.
  - Open pipeline is one tinted row per stage.
  - Recent activity shows the 6 newest entries, not 10 (also in 1.4).
- **Panels (2.5):** rounded 22px, with no shadow. Board cards are rounded 12px and keep a soft shadow, because they can be picked up.
- **Cards (2.10):** probability shows as a small ring in the stage colour, beside the percentage.

---

## Part 1: Requirements

### 1.1 Records

**Organization**

| Field | Type | Rules |
|---|---|---|
| name | text | Required. Unique, ignoring upper or lower case. |
| website | text | Optional. Shown as a link, with `https://` added if it's missing. |
| industry | text | Optional. The form suggests industries already in use. |
| notes | long text | Optional. |

**Contact**

| Field | Type | Rules |
|---|---|---|
| name | text | Required. |
| email | text | Optional. Must look like an email address. |
| phone | text | Optional, free text. |
| job_title | text | Optional. |
| organization | link | Required when the contact is added (see 1.3). |
| status | lead, qualified or customer | Required. Defaults to lead. |

**Deal**

| Field | Type | Rules |
|---|---|---|
| name | text | Required. |
| organization | link | Required when the deal is added (see 1.3). |
| main contact | link | Required when the deal is added. Must work at the deal's organization (Concern 7). |
| stage | New, Qualified, Proposal, Negotiation, Won or Lost | Required. |
| value | whole US dollars | Required, from 0 to 100,000,000. |
| probability | 0 to 100 % | Takes the stage's usual one (1.2) unless set by hand. Fixed for Won and Lost. |
| close_date | date | Required. The expected close date while the deal is open, and the actual one once it's won or lost. |
| position | number | Its place in its pipeline column. Not shown. |

**Activity**

| Field | Type | Rules |
|---|---|---|
| type | note, call or email, or automatic: stage change or status change | Required. Only note, call and email can be chosen. |
| contact or deal | link | Exactly one of the two. |
| description | text | Required. Up to 2,000 characters. |
| occurred_at | date and time | Required. Defaults to now. |
| follow_up_date | date | Optional. |
| done | yes or no | Only matters when there's a follow-up date. Defaults to no. |
| from_stage, to_stage | stage | Only on stage change entries. |

A deal is **open** while its stage is New, Qualified, Proposal or Negotiation. An open deal is **late** when its close date is before today.

### 1.2 Stage rules

These apply whenever a deal's stage changes, from the board, from its form or from its page. Moving a card within its own column changes only its position.

1. **Probability:**
   - The deal takes its new stage's usual probability: New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%.
   - In the deal form, changing the stage updates the probability field straight away, and you can then set it by hand before saving.
   - A probability set by hand is kept until the stage changes again.
2. **Stage change entry:** a stage change entry is added to the deal, such as "Moved from Proposal to Negotiation".
3. **Close date:**
   - To Won or Lost, from any stage: the close date becomes today.
   - Won or Lost to an open stage: the close date stays as it is. The deal shows as late from the next day until someone sets a new date (Concern 3).
4. **Contact status:**
   - When a deal becomes Won, its main contact becomes a customer if they aren't one already. A status change entry is added to the contact, such as "Became a customer when Rooftop solar 180 kW was won".
   - If the deal has no main contact, nothing happens.
   - Reopening a won deal never changes the contact back.
5. **New deals added at Won:** they make the main contact a customer in the same way. Adding a deal doesn't create a stage change entry, because the deal hasn't moved.
6. **Board position:** the deal goes where it was dropped. If its stage changed some other way, it goes to the top of its new column.

All of a stage change, including its entries and the contact's status, is saved together in one transaction.

### 1.3 Links and deleting

- **Links on add:**
  - A new contact must have an organization.
  - A new deal must have an organization and a main contact.
- **Links on edit:**
  - A link that has a value can be changed but not cleared.
  - A link that is blank because its record was deleted shows as "None". The record can be saved with it still blank.
  - While a deal's organization is None, its main contact can't be changed until an organization is chosen, because the contact has to work there (Concern 7).
- **Deleting an organization** keeps its contacts and deals. Their organization becomes None.
- **Deleting a contact** deletes the activities logged on them, including their status change entries. Deals they're the main contact for are kept, with main contact None.
- **Deleting a deal** deletes the activities logged on it, including its stage change entries.
- **Deleting an activity** removes only that activity. Automatic entries can't be deleted.
- **Confirming:** every delete asks first and says what will happen, with real counts. For example: "Delete Harbor Logistics? Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone."

### 1.4 Activities and timelines

- **Logging:** you log an activity on a contact or a deal, from their page. It can have a follow-up date, and the follow-up can be marked done or not done again.
- **Editing:** logged activities can be edited and deleted. Automatic entries (stage change, status change) can't, and the API refuses to change them.
- **What each timeline shows:**

| Timeline | Shows |
|---|---|
| Deal | Everything logged on the deal, and its stage change entries. |
| Contact | Everything logged on the contact, everything on the deals they're the main contact for (stage change entries included), and their status change entries. |
| Organization | Everything on its contacts and its deals, automatic entries included. |

- **Order:** timelines are newest first, by when the activity happened, with ties broken by when it was saved.
- **Entries from elsewhere:** an entry shown on a contact's or organization's timeline that belongs to another record says which, such as "on deal LED retrofit, 3 stores", and links to it.
- **Dashboard follow-ups:** every follow-up that isn't done shows on the dashboard as overdue (before today), today, or upcoming (next 14 days).
- **Dashboard recent activity:** the 6 most recent entries of any kind.

### 1.5 Screens

These are the five sections from the intent, plus a page for each record:

| Address | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations`, `/organizations/:id` | Organization table, organization page |
| `/contacts`, `/contacts/:id` | Contact table, contact page |
| `/deals`, `/deals/:id` | Deal table, deal page |
| `/pipeline` | Pipeline board |

Any other address, or a record that doesn't exist, shows a plain "Not found" page with a link to the dashboard.

Every table has:
- a search box
- sortable column headings
- 25 rows a page
- an Add button
- Edit and Delete on each row

Clicking a row opens the record's page.

The contact table also has a status filter: All, Lead, Qualified and Customer, each with its count.

### 1.6 Commands

These are npm scripts in the root `package.json`, and they work the same on Mac, Linux and Windows:

| Command | Does |
|---|---|
| `npm run dev` | The one command to start Accountable (see below). |
| `npm test` | Runs every unit and end-to-end test. Fails if any test fails. |
| `npm run seed` | Replaces all data with the sample data, after it shows how many organizations, contacts, deals and activities will be lost and "yes" is typed. Add `-- --large` for the large data set. |
| `npm run empty` | Removes every record, asking first the same way. The emptied database stays empty when the app starts again. |

`npm run dev` works like this:
1. It checks that Node 24 or later and uv are installed. If one is missing, it says what's missing and where `docs/STATUS.md` explains how to install it.
2. On the first run it fetches whatever else is missing: Node packages, Python 3.12 through uv, and Python packages. Later runs need no internet connection.
3. It starts the backend and the frontend, waits until both answer, and prints one clear line: `Accountable is running at http://localhost:5173`.
4. Ctrl+C stops both. A port that's already in use gets a plain message saying which variable changes it.

Seed and empty work while the app is running. They change rows inside the database file rather than replacing it, and a browser refresh shows the result. Typing anything other than "yes" changes nothing. The tests seed their own database through the backend's code, so these commands never need a way to skip the question.

Sample data only goes into a new database, one whose file doesn't exist yet.

`docs/STATUS.md` says how to install Node and uv on each system, how to run each command, and where the database file lives.

### 1.7 Sample data

This is the normal sample set. It is deterministic (a fixed random seed), with dates relative to the day it's seeded, so the screens always look current.

- **Organizations:** about 24, in about 8 industries, such as logistics, manufacturing, hospitality, retail, education, healthcare, agriculture and property.
- **Contacts:** about 90, roughly 40% leads, 25% qualified and 35% customers.
  - Every contact has an organization.
  - Every main contact of a won deal is a customer.
- **Deals:** about 70.
  - About 30 were won and 12 lost across the past 12 months, and every one of the last 12 months has at least one win.
  - About 28 are open, across all four open stages, with close dates in the next four months.
  - About 5 open deals are late.
  - Each deal's main contact works at its organization.
- **Stage history:** each deal has stage change entries that walk it to its current stage, dated in order before its close date.
- **Activities:** about 300 notes, calls and emails, spread over the past year.
  - About 6 follow-ups are overdue, 2 are due today and 8 are due in the next 14 days.
  - Some older follow-ups are done.
- **Fictional names:** companies and people are made up. Websites and emails use the reserved `.example` domain, such as `harborlogistics.example`, and phone numbers use the 555-01xx range, so nothing points at a real business.
- **Large set:** it follows the same rules at a bigger size.

### 1.8 Quality

- **Speed:** with the large data set, on a typical laptop:
  - Each screen shows its data within 1 second of opening.
  - Search, sort, paging and the status filter update within 200 milliseconds.
  - A dropped card's column and board figures change the moment it lands.
- **Persistence:** every change is saved by the backend before it's shown as done. If saving fails, the screen goes back to how it was and says so.
- **Browser:** the app works in Google Chrome on a laptop or desktop screen, 1280 × 720 or larger. Other browsers and phones aren't checked.
- **Offline:** after the first run, nothing the app shows needs the internet. Fonts, icons and libraries all come with the app.
- **Console:** no errors or warnings in the browser's console during normal use.
- **Keyboard:**
  - Every action can be done with the keyboard, including moving a card (the drag-and-drop library's keyboard support).
  - Focus is always visible.
  - Form fields have labels.
  - Text meets WCAG AA contrast.

---

## Part 2: Design

### 2.1 Architecture

```
Chrome ──► Vite dev server (127.0.0.1:5173) ──/api──► FastAPI (127.0.0.1:8000) ──► SQLite file
           React app                    proxy        rules + JSON API             data/accountable.db
```

- **Loading:** the browser loads every organization, contact, deal and activity once, through the four list endpoints. TanStack Query caches them.
- **Where things are worked out:**
  - The frontend works out every table, filter, timeline, total and dashboard figure from that cache, with pure functions in `frontend/src/crm/logic/`, so Vitest can test them.
  - The backend owns every rule that changes data: stage rules, links, deletes and read-only entries. pytest tests these.
- **After a change:** each change goes to the API, and the affected lists are refetched. A board move updates the screen first (optimistic update), then saves, and goes back if the save fails.
- **Database file:** it lives at `data/accountable.db`, which git already ignores. `ACCOUNTABLE_DB_PATH` points it elsewhere, which is how the tests use a database of their own.

**Folders:**

```
package.json          npm scripts; "frontend" is a workspace
pyproject.toml, uv.lock
scripts/              setup, dev, data (seed, empty) and test, all .mjs
backend/
  accountable/
    main.py           builds the app and starts it
    cli.py            seed and empty
    testing.py        the reset address, for tests only
    core/             what any part of the app needs: settings, clock, database, errors
    crm/              everything about sales: tables, rules, API, sample data
    migrations/       Alembic, one history for the whole database
  tests/              pytest
frontend/src/
  app/                the shell, the routes, Not found
  components/         general building blocks; ui/ holds shadcn/ui
  lib/                general helpers: calling the API, dates, formatting, search
  styles/
  crm/                everything about sales
    logic/            pure functions: stages, figures, timelines, the board, form rules
    components/       used by more than one page
    pages/            one folder for each section
e2e/                  Playwright Test
```

The scripts use only what comes with Node, so they can run before any package is installed.

**How the folders work:** Accountable will grow beyond sales into a full Business OS, so the code is grouped by business area.

- **One folder for each area:** `crm/` holds everything about sales, on both sides. A later area, such as invoicing, gets its own folder beside it. The MVP doesn't create folders for things that don't exist yet.
- **Imports go one way:**
  - In the backend, `crm/` uses `core/`, and `core/` never uses `crm/`. Only `main.py`, `cli.py`, `testing.py` and `migrations/` use both.
  - In the frontend, `app/` uses `crm/`, which uses `components/` and `lib/`. Those two know nothing about sales.
- **Rules don't know about HTTP:** the functions that change data take a database connection and plain values. The API calls them, and so can tests or anything added later, such as an import.
- **Shared only when it's shared:** a component used by one page lives in that page's folder, and moves to `crm/components/` when a second page needs it.
- **Plain functions:** there are no base classes, repository classes or plug-in system.
- **Later plans:** SQLite's own settings stay in `core/db.py`, so a move to Supabase starts there. Sign-in would go in `core/` too.

### 2.2 Libraries

These are popular, well-supported libraries, in place of custom code:

| Job | Library |
|---|---|
| API | FastAPI, Pydantic, Uvicorn |
| Database | SQLAlchemy Core (no raw SQL) on SQLite |
| Migrations | Alembic, in batch mode, which SQLite needs to change a table |
| UI building blocks | Tailwind CSS with shadcn/ui components (Radix primitives) |
| Data fetching and cache | TanStack Query |
| Tables | TanStack Table (search, sort and paging in the browser) |
| Charts | Recharts |
| Drag and drop | dnd-kit (sortable, with keyboard support) |
| Forms | React Hook Form with Zod |
| Routing | React Router |
| Dates | date-fns; react-day-picker for date fields |
| Messages | Sonner |
| Icons | Lucide |
| Fonts | `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` |
| Tests | Vitest and Testing Library; pytest with FastAPI's test client; Playwright Test using installed Google Chrome |

### 2.3 Database

There are four tables, defined with SQLAlchemy Core and created by Alembic migrations. SQLite runs with foreign keys on, so the database itself applies the delete rules:

| Table | Columns | On delete |
|---|---|---|
| organizations | id, name (unique, case-insensitive), website, industry, notes, created_at, updated_at | — |
| contacts | id, name, email, phone, job_title, organization_id, status, created_at, updated_at | organization_id set to null |
| deals | id, name, organization_id, contact_id, stage, value, probability, close_date, position, created_at, updated_at | organization_id and contact_id set to null |
| activities | id, type, contact_id, deal_id, description, occurred_at, follow_up_date, done, from_stage, to_stage, created_at, updated_at | the activity is deleted with its contact or deal |

- **Checks:** check constraints enforce the allowed stages, statuses and types. Each activity has exactly one of contact_id and deal_id.
- **Storage:** date and time values are stored in UTC and shown in local time. Plain dates (close date, follow-up date) are stored as `YYYY-MM-DD`.
- **Index:** there are indexes on every link column and on `(stage, position)`.
- **Migrations:**
  - When the backend starts, it applies any Alembic migrations not yet applied, before it answers a request. A new database is built the same way, then gets the sample data.
  - Seed and empty apply migrations first, so they work on an older database too.
  - Every later change to the tables comes with a new migration that keeps the rows already there, so real data is never wiped.
  - A test checks that the migrations and the SQLAlchemy Core table definitions match.

### 2.4 API

All endpoints are JSON under `/api`.

| Method and path | Does |
|---|---|
| `GET /api/health` | Says the backend is up. |
| `GET, POST /api/organizations` | List all; add one. |
| `PATCH, DELETE /api/organizations/{id}` | Edit; delete. |
| `GET, POST /api/contacts` | List all; add one. |
| `PATCH, DELETE /api/contacts/{id}` | Edit; delete. |
| `GET, POST /api/deals` | List all; add one (optionally into a stage, at the top). |
| `PATCH, DELETE /api/deals/{id}` | Edit (stage changes follow 1.2); delete. |
| `POST /api/deals/{id}/move` | Body `{stage, index}`. Moves a card to a place in a column and renumbers the columns it left and joined. |
| `GET, POST /api/activities` | List all; log one (note, call or email only). |
| `PATCH, DELETE /api/activities/{id}` | Edit or delete a logged activity. Returns 409 for automatic entries. |

- **Errors:**
  - Invalid input returns 422 with a message for each field, and the form shows it under the field.
  - A missing record returns 404.
  - A rule that blocks a change returns 409 with a plain sentence, such as "Stage change entries can't be edited."
- **Tests only:** when the backend runs for tests, `POST /api/test/reset` reloads the sample data. It doesn't exist otherwise.

### 2.5 Look and feel

The brand takes priority over general design guidance. The app is light mode only.

**Colours**

| Token | Value | Used for |
|---|---|---|
| page | `#F0F4F5` | Page background |
| panel | `#FFFFFF` | Panels, cards, dialogs, tables |
| ink | Midnight `#073B4C` | Text, icons, the navigation rail, the Won stage |
| ink-muted | Midnight at 70% | Secondary text, such as "None" and table metadata. Passes 4.5:1 on white and on the page background. |
| primary | Sea Green `#06D6A0` with Midnight text | Main buttons, the New stage, the revenue line, a done check |
| secondary | Marigold `#FFC145` with Midnight text | The Qualified stage |
| tertiary | Coral `#F78C6B` with Midnight text | The Proposal stage |
| info | Cerulean `#118AB2` with white text (large text only, see below) | The Negotiation stage, links, focus rings |
| alert | Raspberry `#EF476F` with white text (large text only, see below) | The Lost stage, late, overdue, delete |
| muted | Sea Mist `#CDD8DB` | Labels on the navigation rail, empty chart tracks and chart gridlines |

The bright colours fail contrast as text on white, so text uses darker shades. Each passes 4.5:1 on both white and the page background:

| Text shade | Value |
|---|---|
| Sea Green | `#047E5E` |
| Marigold | `#8C6A26` |
| Coral | `#A35C47` |
| Cerulean | `#0F789B` |
| Raspberry | `#C63B5C` |

**White text on Cerulean and Raspberry:** white on the brand colours reaches only 3.96:1 and 3.62:1. That passes AA for large text (24px, or 18.66px bold), which needs 3:1, but not for smaller text, which needs 4.5:1. So behind smaller white text, the fill is the darker text shade, Cerulean `#0F789B` or Raspberry `#C63B5C`, and both reach 5.02:1. That covers the Negotiation and Lost column headers, the Negotiation block in the flow band, the current stage in the stage bar, the overdue count and the Delete button. Fills with no text on them, such as chart bars, probability rings and focus rings, keep the brand colours.

Small badges (stage, status, Late, Overdue) use a pale tint of their colour. Text on a tint needs a slightly darker shade than text on white, except Marigold, whose text shade already passes. Each pair passes 4.5:1:

| Tint | Value | Text on it |
|---|---|---|
| Sea Green | `#D2F8EE` | `#04795A` |
| Marigold | `#FFF4DE` | `#8C6A26` |
| Coral | `#FEEAE4` | `#9B5743` |
| Cerulean | `#D4EAF1` | `#0D6C8C` |
| Raspberry | `#FCDEE5` | `#B33553` |

The dashboard's open pipeline rows follow the same table. Text on a tint is either its shade above or ink, never ink-muted, and text is never faded with opacity. The mockup was drawn before these contrast rules, so where its colours differ, this section wins.

Solid colour fills are kept for buttons, chart marks and column markers. Contact statuses take the brand's three side-by-side colours in order of progress: Lead Coral, Qualified Marigold, Customer Sea Green.

**Type**

- **Instrument Sans:** everything by default, including headings, labels, body and dates.
- **JetBrains Mono:** money, percentages and counts in the dashboard figures, tables, cards and charts, so figures line up.
- **Instrument Serif:** only as an accent, such as the dashboard's greeting line. It never appears in tables or forms.

**Shapes**

- **Panels:** rounded (22px), with no outline and no shadow.
- **Smaller things are rounded less:** board cards and stage rows 12px, badges and fields less. Only board cards have a soft shadow, because they can be picked up.
- **No edge lines:** no border on one edge of a panel or card, and no single line across the top of the page. Late cards and overdue rows are marked with a Raspberry "Late" or "Overdue" badge and Raspberry date text, never a coloured edge.
- **Gradients:** at most one, the soft fill under the revenue line.

**Tone**

- Plain business English with short labels, such as "New deal", "Log activity", "Mark done" and "Delete contact".
- No jargon and no exclamation marks.
- Empty states say what to do next, such as "No deals yet. Add one to start your pipeline."

### 2.6 Layout

- **Navigation:** a narrow Midnight rail, 84px wide, runs down the left of every screen and looks the same on each.
  - It holds the Accountable mark, labelled "Accountable" for screen readers.
  - Then come the five sections in the intent's order: Dashboard, Organizations, Contacts, Deals, Pipeline. Each is an icon with its name underneath in small Sea Mist text.
  - The current section's icon sits on a Sea Green rounded square, and its name turns white.
- **Page header:** the page title, with the page's main action, such as "New deal", at the top right. On the dashboard, the header holds the greeting and the four figures instead (2.7).
- **Widths:** content fits 1280px wide without horizontal scrolling, the pipeline board included.

### 2.7 Dashboard

The dashboard answers "how are sales going" and "what do I do next" with little or no scrolling. It follows the chosen mockup, from top to bottom.

**Header**

- **Date:** shown first in small muted text, such as "Friday, December 18".
- **Greeting:** in Instrument Serif, "Good morning. Here's where sales stand." It says good morning, good afternoon or good evening by the time of day.
- **Follow-up line:** under the greeting.
  - It reads "You have 6 overdue follow-ups and 2 due today", with the overdue part in bold.
  - With one, it says "1 overdue follow-up".
  - With none overdue, it says "Nothing is overdue. You have 2 follow-ups due today."
  - With neither, it says "Nothing is overdue or due today."
- **Figures:** to the right, the four figures in a strip. Each is a large JetBrains Mono figure with a short label under it:

| Figure | Label | Worked out as |
|---|---|---|
| Revenue won this month | "Won this month, 2 deals" | Sum of won deals with a close date this month, and their count. |
| Open pipeline | "Open pipeline, 28 deals" | Total value of open deals, and their count. |
| Expected revenue | "Expected revenue" | Sum of value × probability over open deals. |
| Win rate | "Win rate, 12 months" | Deals won ÷ deals won or lost, for the last 12 months by close date. |

**Flow band**

The flow band is the sales funnel, and the dashboard's one bold element. It runs the full width under the header.
- **Blocks:** one for each stage from New to Won, in its stage colour. Its height is in proportion to the value that reached that stage, and its share of New's value is inside it.
- **Labels:** under each block, the stage name, the value reached and the number of deals.
- **Bands between blocks:** the blocks are joined by tapering bands. Each band shows the share of value that carried on to the next stage, with the value of deals lost at that stage under it in Raspberry.
- **What it covers:** deals that are open, or that were won or lost in the last 12 months.
- **How reach is worked out:**
  - A deal has reached every stage up to its furthest one: its current stage if it's open or won, or the last open stage it was in if it's lost.
  - A lost deal counts as lost at that last open stage. A deal moved from Negotiation to Won and then to Lost counts as lost at Negotiation, so the Won block only holds deals that are won.
  - A lost deal whose stage change entries show no open stage, or that has no entries, counts as lost at New.

**Second row**

- **Revenue won (line chart):** won value per month for the last 12 months, with the 12-month total in the corner. It's a Sea Green line with a soft fill, and hovering a point shows the month, the value and the number of deals.
- **Follow-ups:** an agenda of the follow-ups that aren't done, in date order: overdue first, then today, then the next 14 days.
  - **Each row:** the due date on the left ("Today" for today, Raspberry when overdue), a "Mark done" checkbox, the description and a link to its contact or deal. Overdue rows also say how late they are, such as "6 days overdue".
  - **Overdue count:** a Raspberry pill in the panel's corner.
  - **Which ones show:** 6 in total. Up to 3 overdue, the longest overdue first, then the ones due today, then upcoming ones, soonest first. If that comes to fewer than 6, more overdue ones fill the space. With the sample data, that's 3 overdue, 2 due today and 1 upcoming, as in the mockup.
  - **The rest:** a link such as "10 more follow-ups" opens the whole list in place, in date order.
  - **Marking done:** a follow-up marked done leaves the list.
- **Height and fold:** the two panels are the same height. In a 1440 × 900 window the whole follow-ups panel is above the fold.

**Third row**

- **Deals won and lost (bar chart):** the count per month for the last 12 months, as grouped bars. Won bars are Midnight and Lost bars are Raspberry.
- **Open pipeline:** one row per open stage, tinted in its stage colour, with the stage name, the number of deals, the value and the expected revenue.
- **Recent activity:** the 6 newest entries of any kind. Each has an icon for its type, a short description, its record as a link, and how long ago it happened. Automatic entries are in muted text.

Every figure is computed from the loaded data, so marking a deal won or adding a follow-up shows on the dashboard straight away. A won deal counts in the month of its close date, which is the day it was won.

### 2.8 Tables

There are three tables: organizations, contacts and deals. They use TanStack Table in the browser.

- **Columns:**

| Table | Columns, with the default sort first |
|---|---|
| Organizations | Name ↑, Industry, Website, Contacts, Open deals, Open pipeline value |
| Contacts | Name ↑, Organization, Job title, Email, Phone, Status, Last activity |
| Deals | Close date ↑, Name, Organization, Main contact, Stage, Value, Probability, Expected revenue |

- **Last activity:** on the contact table, this is the date of the newest entry on the contact's timeline (1.4). It counts entries on the deals they're the main contact for and automatic entries, so the table and the contact's page always agree. A contact with no entries shows "None" in muted text.
- **Sorting:** clicking a heading sorts by that column, and clicking again reverses the order. An arrow shows the current sort.
- **Search:** it matches any text column, ignoring case, and resets to page 1. A footer reads "1–25 of 312", with previous and next buttons.
- **Rows:**
  - Clicking a row opens the record's page.
  - Edit and Delete sit in a menu at the end of the row, with each row's name in their accessible labels.
  - A late deal shows a Late badge next to its close date.
  - A blank link shows "None" in muted text.
- **Status filter:** on the contact table, a segmented control above it: All, Lead, Qualified, Customer.

### 2.9 Record pages

Each record page has a header with the record's key facts and Edit and Delete buttons, then its linked records and its timeline.

- **Organization:**
  - Header: name, industry, website and notes, plus three figures: open pipeline, revenue won and number of contacts.
  - Linked records: its contacts (name, job title, status) and its deals (name, stage, value, close date).
  - Timeline: everything that has happened with the organization (1.4). There's no "Log activity" here, because activities are logged on a contact or deal.
- **Contact:**
  - Header: name, status badge, job title, organization link, and email and phone as links that start an email or call.
  - Linked records: the deals they're the main contact for.
  - Timeline: their timeline, with "Log activity" at the top.
- **Deal:**
  - Header: name, organization and contact links, value, probability, expected revenue, and close date with a Late badge.
  - Stage: a stage bar showing the six stages, with the current one filled. Clicking another stage changes it, following 1.2.
  - Timeline: the deal's timeline, with "Log activity" at the top.

**Log activity** is a compact form above the timeline:
- a choice of Note, Call or Email
- the description
- when it happened (defaults to now)
- an optional follow-up date

**Timeline entries** show:
- an icon for the type
- the description
- the date and time, as both a relative and an exact date
- for an entry that belongs to another record, "on deal…" or "with contact…"
- a follow-up chip with its date and a done checkbox

Logged entries have Edit and Delete. Automatic entries have neither, and are drawn quieter, with a small icon and muted text.

### 2.10 Pipeline

- **Header:** the page title, then the total value and expected revenue of open deals as two figures, with "New deal" at the right.
- **Columns:** six, left to right in stage order, sharing the board's width equally. They're about 210px each in a 1440px window and never narrower than 180px, so all six fit from 1280px up with no sideways scrolling.
  - **Headers:** arrow-shaped blocks in their stage colours, which together form one band like the dashboard's. New starts flat on the left, and Lost ends flat on the right. Each header has the stage name, the count and an "Add deal" button.
  - **Figures:** under each header, the column's total value and its expected revenue in short form, such as "$21k expected". Won counts at 100% and Lost at $0.
  - **Scrolling:** each column scrolls on its own, and the board fills the window's height.
- **Cards:** white, rounded 12px, with a soft shadow. Each shows:
  - the deal name and the organization
  - the value
  - the probability, as a small ring in the stage colour with the percentage beside it
  - the close date, with a Late badge when late

  Clicking a card opens the deal.
- **Dragging:** dnd-kit starts a drag after a few pixels of movement, so a click still opens the deal.
  - A dropped card stays exactly where it was dropped, and all figures update straight away.
  - The move is then saved through `/api/deals/{id}/move`.
  - A move to another column shows a message naming everything that changed (Concern 4).
  - The keyboard can pick up, move and drop a card too.
- **Every deal is on the board,** including every won and lost deal. With 500 deals this is a few hundred cards, which plain rendering handles. If the speed check in 1.8 fails, the plan may switch the long columns to virtual scrolling.

### 2.11 Forms and dialogs

- **Opening:** add and edit forms open in a dialog. They're the same form for both, with the record's values filled in when editing.
- **Pickers:** organization and contact pickers are searchable lists, because there can be 1,000 contacts. The deal form's contact picker lists only contacts at the chosen organization, and is disabled until one is chosen.
- **Errors:** they show under the field, in plain words, such as "Enter a name" or "That organization already exists".
- **Saving:** Save is disabled while saving. A message confirms the save, and the dialog closes.
- **Delete dialog:** it names the record and says what happens to linked records, with counts (1.3). It has a Raspberry "Delete" button and a "Cancel" button, and Cancel has the focus. Deleting from a record's page goes back to its table.

---

## Part 3: Testing

`npm test` runs all three kinds of test in turn and fails if any one fails. The tests use their own database file and their own ports (5183 and 8010), so they never touch your data and can run while the app is running.

### Frontend unit tests (Vitest)

- Dashboard figures, checked against hand-worked data:
  - revenue and deals won by month, including a deal won in its month
  - open pipeline, expected revenue and win rate
  - funnel reach, including a deal lost from Proposal and one moved from Won to Lost
  - follow-up groups, and which 6 the panel shows
- Board totals before and after a move.
- Timeline building: a contact's timeline includes their deals' entries, and an organization's includes everything on its contacts and deals, newest first.
- Late detection, money and date formatting, and table search across columns.
- The form schemas: required fields, email format and the value range.

### Backend unit tests (pytest)

- **Stage rules:**
  - probabilities, and a hand-set probability kept until the stage changes
  - the stage change entry
  - the close date becoming today on Won and Lost, and kept when a deal is reopened
  - the contact becoming a customer and staying one on reopen
  - nothing happening when there's no main contact
- **Moves:** position renumbering within and between columns.
- **Links:**
  - required on add
  - a value can't be cleared on edit, but a blank one can stay blank
  - the main contact must work at the deal's organization, and can't be changed while the organization is None
- **Deletes:** what's kept, what's set to None and what's removed, for each kind of record.
- **Automatic entries:** they can't be edited or deleted (409).
- **Migrations:**
  - A new database migrates to the latest tables.
  - The migrations match the table definitions.
  - Upgrading a database that already has data keeps every row.
- **Validation:** unique organization names and value limits.
- **Seed and empty:**
  - The sample data meets every rule in 1.7.
  - Seed and empty only act on "yes".
  - An emptied database stays empty on start.
  - A new database gets the sample data.

### End-to-end tests (Playwright Test, installed Google Chrome)

The tests start the backend and frontend themselves, on the test ports with a fresh seeded database. They reset it through `/api/test/reset` where a test needs clean data. Every test fails on any browser console error.

One test, or a group, per success criterion:

1. The app opens on the dashboard with sample data on every screen.
2. For each table:
   - add, search, sort, page, edit and delete
   - changes survive a reload
   - the delete dialog's counts, and linked records showing None afterwards
3. The contact status filter, the linked records on each page, and the organization and contact timelines including deal entries.
4. **Pipeline:**
   - Drag to another column: the stage and probability change on the deals table, the totals change straight away, and the board survives a reload.
   - Drag within a column: the new place survives a reload.
   - Drag to Won: the close date becomes today and the contact becomes a customer.
   - Add in a column: the deal starts at that stage.
   - Late cards show a badge.
5. Log an activity with a follow-up on a contact and on a deal: it appears newest first. A stage change entry appears and has no edit or delete. Marking a follow-up done removes it from the dashboard.
6. The dashboard's figures match the data, and change after a deal is won and after a follow-up is added.
7. Screenshots of every screen, for the by-eye check against the chosen mockup (`docs/mockups/mockup-3-flow-led.png`) and the brand. Also, in a 1440 × 900 window, checks that:
   - the dashboard's follow-ups panel is fully visible
   - all six pipeline columns fit without sideways scrolling
8. With the large data set: each table's search, sort and paging stay within the 1.8 budgets, with some leeway for test timing.
9. Starting from the dashboard, each question in criterion 9 is answered within two clicks.
10. This criterion is done by people: first the coding agent goes through the app in Chrome, then the owner.

The by-eye check (criterion 7) and the hands-on run-through (criterion 10) can't be automated. Passing tests is necessary, but it isn't enough.
