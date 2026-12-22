# Activities and follow-ups

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Decisions

6. **Stage changes in the timeline.** "Moved from Proposal to Negotiation" is stored as an activity of a fourth, system type, `stage_change`. It is never offered in the activity form and can't be edited or deleted. When its deal is deleted it is kept with no deal, like any other activity, and shows in recent activity as "Moved from Proposal to Negotiation (deleted deal: Name)", using the deal name stored on the entry.

## Requirements

### Activities and follow-ups

- **R34** An activity has a type (note, call or email), a description (required), when it happened (date and time, default now), and optionally a follow-up date and whether that follow-up is done.
- **R35** "Log activity" on a contact's or deal's page opens the form already linked to that record. An activity logged on a deal is also linked to the deal's main contact, if it has one, so it appears in both timelines.
- **R36** Activities in a timeline can be edited and deleted. Deleting asks first.
- **R37** A follow-up that isn't done shows on the dashboard: as overdue if its date has passed, or as upcoming if it falls within the next 14 days. A checkbox marks it done, after which it leaves the list. A follow-up also shows its due date in the timeline.

## Design

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer.

| Table | Columns |
|---|---|
| `activities` | `type` (`note`, `call`, `email`, `stage_change`), `description`, `occurred_at`, `contact_id` and `deal_id` (both optional; set to empty when the record is deleted), `deal_name` (kept for stage changes, decision 6), `follow_up_date`, `follow_up_done` |

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET/POST /activities`, `PUT/DELETE /activities/{id}` | Log, edit and delete activities. Every activity carries its organization (R51). Stage changes answer 409 to edits and deletes. |
| `POST /activities/{id}/done` | Marks a follow-up done or not done. |
