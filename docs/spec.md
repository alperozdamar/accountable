# Spec: Accountable

This spec describes Accountable as it stands today: the problem it solves, what it does and how it's built. It is the reference for the product, split by area: this file is the summary of the whole product, and the detail is in one file per area in `docs/specs/`. Every change updates the files it affects at the Design stage, so that they describe the product as it will be once that change merges. The stack is in `docs/TECH_STACK.md`, and the look follows the brand skill (`.claude/skills/brand/SKILL.md`).

## Problem

A small B2B software business, selling software subscriptions and services to other companies, keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it.** One salesperson at a small B2B software company, using Accountable on their own computer every day. No other systems are involved.

**Light and dark.** Accountable has a light mode, the default, and a dark mode. A toggle in the sidebar switches between them on every page, and the app remembers the choice.

**Five sections.** The Dashboard shows how sales are going at a glance. Organizations, Contacts and Deals are searchable tables of the companies, people and potential sales. The Pipeline shows the deals as cards on a board, one column per stage. Notes, calls and emails, with follow-ups, are logged on contacts and deals. The area files below say exactly what each one does.

**How it runs.**

- One documented command starts it on Mac, Linux and Windows, and it needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.

**Not in the product yet:** sign-in, user accounts or several people sharing the same data, and a record of who did what; making it available beyond the computer it runs on; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. Each of these would be a change of its own.

## Index

Requirement numbers (R1 to R61) and decision numbers (1 to 12) are unique across all the files, and are never reused.

| File | What it covers |
|---|---|
| `docs/specs/general.md` | The app as a whole: how it runs, tables and forms, architecture, libraries, the shared screens, accessibility, and the tests (R1 to R10) |
| `docs/specs/organizations.md` | Organizations (R11 to R14) |
| `docs/specs/contacts.md` | Contacts (R15 to R19, R50) |
| `docs/specs/deals.md` | Deals, stages, probability and close dates (R20 to R27, R49) |
| `docs/specs/pipeline.md` | The pipeline board (R28 to R33) |
| `docs/specs/activities.md` | Activities and follow-ups (R34 to R37) |
| `docs/specs/dashboard.md` | The dashboard (R38 to R45, R51) |
| `docs/specs/sample-data.md` | The sample data (R46 to R48) |
| `docs/specs/security.md` | Security (R52 to R56) |
| `docs/specs/dark-mode.md` | Light and dark mode (R57 to R61) |
