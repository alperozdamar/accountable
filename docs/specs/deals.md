# Deals

Part of the Accountable spec. The overview and index are in `docs/spec.md`. This file covers the Deals table and record page, and stages, probability and close dates.

## Decisions

2. **Six stages, five brand colors.** The brand gives five colors in a set order, but the pipeline has six stages, and Won and Lost need to read as good and bad. New is Sea Mist, Qualified Cerulean, Proposal Marigold, Negotiation Coral, Won Sea Green and Lost Raspberry. This breaks the brand's order for side-by-side items, in favor of colors that mean something.
7. **A hand-set probability and a stage change in the same save.** When a deal's form changes the stage and leaves the probability as it was, the deal takes the new stage's usual probability. If the same save also changes the probability, that value is kept.
8. **Leaving Won or Lost.** When a deal moves back to an open stage, its close date stays as it was, and the salesperson can edit it. The deal shows as late if that date has passed.

## Requirements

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

## Design

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer.

| Table | Columns |
|---|---|
| `deals` | `name`, `organization_id` (optional; set to empty when the organization is deleted), `contact_id` (optional; set to empty when the contact is deleted), `stage`, `value`, `probability`, `close_date`, `position` (its place in its column) |

`position` is a number, and a dropped card takes a value between its new neighbors', so a move only changes the card that moved. When two neighbors get too close, the backend renumbers that column.

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET/POST /deals`, `GET/PUT/DELETE /deals/{id}` | As above. Read includes the timeline. The list takes a `stage` filter. A main contact who doesn't work at the deal's organization answers 422. |
| `POST /deals/{id}/move` | Body: `stage` and the ids of the cards above and below. Applies R25 to R27 and returns the updated deal. |
