# Pipeline

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Decisions

4. **Won and Lost columns stay short.** The Won and Lost columns show deals closed in the last 90 days, and say how many older ones there are, with a link to the Deals table filtered to that stage. Their totals count only the deals shown. Open columns show every deal.

## Requirements

### Pipeline

- **R28** One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. Won and Lost show deals closed in the last 90 days, plus a count of older ones and a link to them (decision 4).
- **R29** Each card shows the deal's name, organization, value, probability and close date. A late card is marked in Raspberry and labeled "Late". Clicking a card opens the deal.
- **R30** Dragging a card to another column changes its stage, following R25 to R27. Dragging within a column, or to any position in another column, sets its place. Its place is saved and kept after a refresh.
- **R31** The board's header shows the total value and expected revenue of all open deals, and the number of late deals. Each column's header shows its number of deals, total value and expected revenue. All of them update the moment a card is dropped, before the server replies. If the server rejects the move, the card goes back and a message says why.
- **R32** Each column has an "Add deal" button that opens the deal form with that stage already chosen. The new deal goes to the top of the column.
- **R33** Dragging also works from the keyboard: Space picks a card up, the arrow keys move it within its column and across columns, Space drops it and Escape cancels. A screen reader hears where the card is as it moves.

## Design

### API

All under `/api`. Errors come back as `{ "detail": "message in plain English" }` with a 4xx code.

| Method and path | What it does |
|---|---|
| `GET /pipeline` | Every column's cards in order, with each column's and the board's totals. |

### Screens

**Pipeline** (from mockup B, inside A's shell). The page heading sits on the left, and the board's totals on the right: open pipeline, expected revenue and the number of late deals, in JetBrains Mono. Below them are six columns side by side across the full width, on a pale grey-blue column background with a 16 px radius.
- **Column headers** are filled with the stage color. They show the stage name, the count, the total value, and the expected revenue, or "Last 90 days" for Won and Lost. Text is Midnight on Sea Mist, Marigold, Coral and Sea Green, and white on Cerulean and Raspberry, as the brand gives.
- **Cards** are white with a 12 px radius. Each shows the value first and largest in JetBrains Mono, then the deal's name and organization, then a thin probability bar in the stage color, then the probability and the close date. Won and Lost cards show "Closed" and the date, with no bar.
- **A late card** has a pale Raspberry ring and reads "Late, Nov 20" in darkened Raspberry.
- **While dragged,** a card lifts with a shadow and a slight tilt.
- **Each open column** ends with a dashed "Add deal" button. Won and Lost end with "10 older. See in Deals".
- **Long columns** scroll on their own and end in a rounded strip.
