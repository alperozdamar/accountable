# Contacts

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Requirements

### Contacts

- **R15** Fields: first name and last name (both required), email, phone, job title, organization (required), status (lead, qualified or customer; new contacts start as lead).
- **R16** Table columns: name, organization, job title, email, phone, status. Status shows as a colored label.
- **R17** A status filter above the table: All, Leads, Qualified and Customers, each with its count. It works together with the search.
- **R18** The contact's page shows their details, a link to their organization, their deals, and a timeline of their activities, newest first.
- **R19** Deleting a contact asks first, saying how many deals will be kept with no main contact and how many activities with no contact.
- **R50** When a contact moves to another organization, deals at their old organization lose them as main contact, so those deals stay valid and editable. Deals with no organization keep them. Their activities stay linked to them.

## Design

### Data model

All tables have an integer `id`, plus `created_at` and `updated_at`. Money is stored as whole dollars in an integer.

| Table | Columns |
|---|---|
| `contacts` | `first_name`, `last_name`, `email`, `phone`, `job_title`, `organization_id` (required; the database refuses to delete an organization that has contacts), `status` (`lead`, `qualified`, `customer`) |

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET/POST /contacts`, `GET/PUT/DELETE /contacts/{id}` | As above. The list takes a `status` filter. Read includes deals and timeline. Edit applies R50. |
