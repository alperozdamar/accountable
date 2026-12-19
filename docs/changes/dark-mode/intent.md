# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- The toggle sits in the sidebar footer, so it is on every page.
- The choice is kept in the browser's local storage, not the database, and is applied before the first paint so there is no flash of light mode.
- Dark mode uses the brand's dark colors as given: page `#04232E`, black panels and cards, Sea Mist `#CDD8DB` ink. Sea Green and Marigold are lightened for small text, and each pairing is checked against WCAG AA.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
