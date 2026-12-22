# Accounts and sign-in

Part of the Accountable spec. The overview and index are in `docs/spec.md`. This file covers who can use Accountable, signing in and out, the user menu, and the record of who added and changed each record.

## Decisions

13. **People are added in Supabase.** Accounts live in Supabase Auth, with an email and a password. There is no sign-up page, no password reset, and no sign-in with Google or by emailed link. Someone who needs access is added, or removed, in Supabase's dashboard.
14. **The user comes from the token, never from the request.** The browser signs in with Supabase using the publishable key, which is the only key it holds. It sends the resulting token with every API call, and the backend checks the token and takes the user's id and email from it. No request can say who it is from.
15. **The email is stored with the id.** Each record keeps the id and the email of the user who added it and of the user who last changed it, as they were at the time. "Added by" shows the email without asking Supabase. If a person's email changes later, older records keep the old one. Records made by the seed have no user and show "Sample data".

## Requirements

### Signing in

- **R62** Signed out, every page shows the sign-in screen and nothing else: the Accountable name, an email field, a password field and a "Sign in" button. A wrong email or password shows "That email or password is not right" and keeps what was typed in the email field. The screen follows the theme (R57).
- **R63** Signing in takes the person to the page they asked for, or the Dashboard if they came to the start page. There is no sign-up, password reset or other way to sign in (decision 13).
- **R64** The sign-in is kept in the browser, so a reload or a restart keeps the person signed in. When it runs out or Supabase no longer accepts it, the next page or action shows the sign-in screen again.
- **R65** Every API route answers 401 without a valid token, apart from `GET /api/health`, which answers only `{ "status": "ok" }` so the host can tell the app is up. The checks are in the backend, not only in the browser (decision 14).
- **R66** Everyone who signs in sees and can change the same organizations, contacts, deals and activities. There are no roles or permissions.

### The user menu

- **R67** On the right of the top bar is a round button showing the person's initials, taken from their email: the first letters of the two parts of the name before the "@", split at a dot, dash or underscore, or the first two letters if there is one part. It opens a menu with the person's email, the theme choice (R57) and "Sign out". The menu works by keyboard and closes on Escape, returning focus to the button.
- **R68** "Sign out" ends the session in the browser and shows the sign-in screen. Nothing from the previous person's data is left on screen.

### Who added and changed records

- **R69** Every organization, contact, deal and activity records the user who added it and the user who last changed it, set by the backend from the token (decision 14, decision 15). Neither can be set or edited from a form or an API body.
- **R70** An organization's, contact's and deal's page shows "Added by" with the email and the date in its details panel. Each entry in a timeline shows who added it. Stage changes show the user who moved the deal. Records made by the seed show "Sample data".
- **R71** "Last changed by" is recorded but is not shown in this version.

## Design

### Screens

**Sign-in.** A centered white panel, 400 px wide, on the page color: the Accountable name in Instrument Sans with the Instrument Serif tagline, "Sales, kept honest", labeled fields, and a Sea Green button with Midnight text. The error message is in Raspberry under the fields. No other links.

**Top bar.** A bar across the top of every signed-in page, on the page color with no line under it. The search box (R72) is on the left, and the user menu button on the right. The sidebar sits below the Accountable name on the left, as before.

**User menu.** A small white panel (black in dark mode), rounded, with a shadow and a faint teal ring where it floats (see Panels in `general.md`). The email at the top in muted text, then the theme choice as three radio items, then "Sign out". The initials button is Sea Green with Midnight text.

**Added by.** In the details panel of a record page, a row "Added by" with the email and, in JetBrains Mono, the date. In a timeline, the email is in muted text after the time, such as "Yesterday, 14:20 · sam@example.com".

### Data model

Each of `organizations`, `contacts`, `deals` and `activities` gets four columns: `created_by_id` and `created_by_email`, and `updated_by_id` and `updated_by_email`. All are optional, because the seed leaves them empty. The id is the Supabase user's id, kept as text.

### API

| Method and path | What it does |
|---|---|
| Every route under `/api` except `GET /health` | Needs `Authorization: Bearer <token>`. 401 with `{ "detail": "Sign in to continue" }` if the token is missing, invalid or expired. |
| Record routes, read | Include `created_by_email` and `created_at`. |
