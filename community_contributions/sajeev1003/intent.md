# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month, the open pipeline and its expected revenue (each deal's value times its probability of close), a sales funnel showing how much value reaches each stage, recent activity, and the follow-ups that are coming up or overdue. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. Which figures each one shows, and how, is the designer's call.
- **Organizations**: the companies we do business with. Open one to see its contacts, its deals and a timeline of everything that has happened with them.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves. Every deal is on the board, including every Won and Lost deal, and each column scrolls on its own.

Every table has a search box, columns you can sort by clicking their headings, pages to move through its rows, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted. Deleting a contact or deal also deletes the activities logged on it, but deleting never removes another organization, contact or deal: an organization's contacts and deals are kept, and so are the deals a contact is the main contact for. Their link to the deleted record then shows as None.

From any contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done. Activities can be edited and deleted too. An activity shows in the timeline of the contact or deal it was logged on. Everything on a deal, including its stage-change entries, also shows in its main contact's timeline, and an organization's timeline shows everything logged on its contacts and deals. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself. When a deal is won, its main contact becomes a customer, if they aren't one already, and an entry says so in their timeline. If a won deal is reopened, moved back to an open stage, its main contact stays a customer; their status doesn't change back by itself. Entries like these are made by Accountable itself, and they can't be edited or deleted.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization and the main contact it is with, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Each stage has a usual probability of close (New 5%, Qualified 20%, Proposal 40%, Negotiation 70%, Won 100%, Lost 0%), and a deal takes its new stage's probability when it moves; a probability set by hand is kept until the stage changes. When a deal moves to Won or Lost, its close date is set to the day it moved, and it can still be edited afterwards. What happens to the close date when a won or lost deal is reopened is the spec's call.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

Links are required when a record is added: every contact has an organization, and every deal has an organization and a main contact. Editing can't clear a link. A link left blank because the record it pointed to was deleted shows as None, and the record can still be edited and saved with it blank until someone fills it in.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue. What the business sells, and so the deal names, values and customers' industries, is the designer's call, as long as it's realistic and consistent.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows. Node and uv must already be installed, and the documentation says how to install them. The first run fetches whatever else is missing, then starts the app and prints its address. Only that first run needs an internet connection, so everything the app shows, including the brand's fonts, comes with the app.
- It works in Google Chrome. Other browsers aren't checked for the MVP.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- It stays quick with up to about 1,000 contacts, 500 deals and 5,000 activities. The app loads every row, and the tables search, sort and page in the browser. The pipeline board doesn't page; each column scrolls.
- One documented command, `npm run seed`, resets the data to the sample data, to start again from scratch. A second, `npm run empty`, removes every record, to start using Accountable with real data. Before either one changes anything, it says how many of each kind of record will be lost, and it only goes ahead if "yes" is typed. Neither keeps a backup. An emptied database stays empty when the app starts again: sample data only goes into a new database.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; backups.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in Chrome and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, paged through, edited and deleted from their tables, and every change is still there after a refresh and after a restart. A new contact needs an organization, and a new deal needs an organization and a main contact. Deleting asks first, removes the activities logged on what's deleted, and keeps every linked organization, contact and deal, with the link showing None. The reset command brings back the sample data and the empty command removes every record; each one says what will be lost and waits for "yes" first, and an emptied app is still empty after a restart.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. An organization's timeline shows everything logged on its contacts and deals, and a contact's timeline includes everything on the deals they're the main contact for, including those deals' stage-change entries.
4. Dragging a deal to another column on the pipeline changes its stage, sets its probability of close to that stage's usual one, and the deals list shows both. Moving a deal to Won or Lost sets its close date to that day, and winning it makes its main contact a customer, who stays one if the deal is reopened. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Every Won and Lost deal stays on the board, and long columns scroll.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage, which can't be edited or deleted. Everything on a deal, its stage-change entries included, also appears in its main contact's timeline. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up. A deal marked won counts in the month it was won.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. With about 1,000 contacts, 500 deals and 5,000 activities, every table still searches, sorts and pages without a noticeable wait, and the dashboard and pipeline board stay quick.
9. Someone new to Accountable, with only the sample data and no instructions, can find which companies we deal with, who our contacts are, what's in the pipeline, what happened last with a customer and what needs doing next, each within a couple of clicks of the dashboard.
10. Before it's called done, the coding agent first uses it end to end in Google Chrome, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console, fixing what it finds. Then the project owner uses it themselves and has the final say, including on how it looks. Passing tests is necessary, but it isn't enough.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.
