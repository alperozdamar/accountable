# Search

Part of the Accountable spec. The overview and index are in `docs/spec.md`. This file covers the search box in the top bar. The search boxes above the Organizations, Contacts and Deals tables are separate and unchanged (R7).

## Requirements

### Search

- **R72** The top bar of every signed-in page has a search box, labeled "Search organizations, contacts and deals".
- **R73** Typing at least 2 characters shows a dropdown of matches, grouped under "Organizations", "Contacts" and "Deals", up to 5 in each group, in the order the groups are listed. A group with no matches is left out. When nothing matches at all, the dropdown says "No results for" and the text typed.
- **R74** A match is any part of a name, ignoring case, so "acm" finds "Acme Corp" and "ACME" alike. Organizations and deals match on their name. Contacts match on first name, last name or the two together. Each result shows the name, with the organization beside a contact or deal, and the deal's stage.
- **R75** Picking a result, by click or by Enter, opens that record's page and closes the dropdown. Search works the same on SQLite and Postgres, so the tests and the live app agree.
- **R76** The dropdown works by keyboard: the arrow keys move through the results, Enter opens the one selected, Escape closes it and keeps the text. A screen reader hears the number of results and the one selected. The `/` key, when no field has focus, moves focus to the search box.

## Design

### Screens

**Search box.** In the top bar, 360 px wide, with a Lucide search icon. The dropdown is a panel under it, with the same surface and floating shadow as other floating panels. Group headings are small and muted. Rows are 40 px high, with a light hover color, and the selected row has the soft Sea Green background used for the current sidebar item. The text typed is not highlighted in the results.

### API

| Method and path | What it does |
|---|---|
| `GET /search?q=` | Up to 5 organizations, 5 contacts and 5 deals matching `q` (R74), as `{ organizations, contacts, deals }`. Each has `id` and `name`, a contact or deal also has `organization_name`, and a deal has `stage`. `q` shorter than 2 characters answers empty lists. `q` is limited to 200 characters (R54). |
