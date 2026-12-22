# Sample data

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Decisions

3. **Sample data stays current.** The seed builds every date relative to the day it runs, so a fresh database or `npm run seed` always shows the past 12 months, deals closing soon, and follow-ups due soon and overdue.

## Requirements

### Sample data

- **R46** `npm run seed` (local only, R81), and the first start with an empty database, including the first start on Supabase, fill it with about 20 organizations in at least 6 industries, 60 contacts at every status, 45 deals at every stage (mostly $5,000 to $250,000), and 150 activities over the past 12 months.
- **R47** Dates are relative to the day the seed runs (decision 3). There are Won and Lost deals in every one of the past 12 months, open deals due in the next three months, at least 4 late deals, at least 5 overdue follow-ups and at least 5 due in the next 14 days.
- **R48** The data is realistic for a B2B software seller: plausible company and person names, job titles such as "VP Operations", deal names such as "200-seat Analytics renewal" (the organization shows beside the name, so it isn't repeated in it), and notes in plain English. Introductions and first calls are only logged on leads and qualified contacts, never on customers. It's fixed, not random, so every reset gives the same data relative to the day it runs.
- **R85** Seeded records belong to no user: their added-by and changed-by are empty, and the app shows "Sample data" as who added them (R70).
