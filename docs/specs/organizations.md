# Organizations

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Requirements

### Organizations

- **R11** Fields: name (required, unique ignoring case, including non-English letters), website, industry (chosen from a fixed list), notes.
- **R12** Table columns: name, industry, website, number of contacts, number of open deals, open pipeline value.
- **R13** The organization's page shows its details, its contacts and its deals, each in a small table that links to the record.
- **R14** An organization with contacts can't be deleted. The Delete button still asks, and the message says how many contacts it has and that they must be moved or deleted first. Without contacts, deleting asks first, says how many deals will be kept with no organization, and then deletes it.

## Design

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer.

| Table | Columns |
|---|---|
| `organizations` | `name` (unique, ignoring case), `website`, `industry`, `notes` |

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET/POST /organizations`, `GET/PUT/DELETE /organizations/{id}` | List with counts, add, read with contacts and deals, edit, delete. Delete answers 409 if it has contacts. A duplicate name answers 409. |
| `GET /organizations/{id}/delete-impact` | What a delete would do, for the confirm dialog. Contacts and deals have the same. |
