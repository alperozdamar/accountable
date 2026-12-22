# Dashboard

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Decisions

5. **What "reaches each stage" means for the funnel.** The funnel counts each deal at its current stage and every open stage before it. So a deal in Negotiation also counts in New, Qualified and Proposal, and a Won deal counts in every open stage. Lost deals are left out, because the app doesn't record how far they got. The funnel shows both the number of deals and their value at each stage.

## Requirements

### Dashboard

- **R38** A row of summary tiles: open pipeline (value and count), expected revenue, revenue won this month, and win rate over the last 12 months (Won divided by Won plus Lost, by close date).
- **R39** Line chart: revenue won by month over the last 12 months, ending with the current month, by close date.
- **R40** Bar chart: deals won by month over the same 12 months.
- **R41** Pipeline visual: the funnel, a horizontal bar for each open stage plus Won, showing the number of deals and their value (decision 5), in the stage colors.
- **R42** Open pipeline by stage: value and expected revenue of each open stage, as a stacked bar or a set of tiles.
- **R43** Recent activity: the 10 newest activities of all types, including stage changes, each linking to its contact or deal.
- **R44** Follow-ups: every open follow-up in R37, overdue first, oldest first, then upcoming, soonest first, each with its contact or deal and a "Done" checkbox.
- **R51** Each entry in recent activity and follow-ups also names and links to its organization: the deal's organization if it has a deal with one, otherwise the contact's.
- **R45** Every figure is worked out from the data each time the page loads, so it matches the tables and reflects changes at once.

## Design

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET /dashboard` | The tiles, both charts' monthly series, the funnel, open pipeline by stage, recent activity and follow-ups. |

### Screens

**Dashboard.**
1. The four summary tiles across the top, with the main figure large in JetBrains Mono.
2. The line chart, revenue won (Sea Green line, soft fill), beside the bar chart, deals won (Cerulean bars).
3. The funnel, as horizontal bars narrowing from New to Won in the stage colors, with the count and value beside each, next to open pipeline by stage.
4. Follow-ups (overdue labeled in Raspberry) beside recent activity, each entry naming its contact or deal and its organization (R51).

Charts use JetBrains Mono for axis figures, short money labels such as `$120k`, and tooltips that show the exact figure.
