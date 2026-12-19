# Plan: dark mode

This plan builds what `docs/spec.md` describes for dark mode (R57 to R61, decisions 11 and 12, "Colors and modes", the "Dark mode" screens block). Success criteria (1 to 3) refer to `intent.md` in this folder. It is frontend only: no backend, API, database or dependency changes.

## Files that change

### Frontend

| File | Change |
|---|---|
| `frontend/index.html` | A small inline script in `<head>`, before the app loads, that reads the stored mode and sets `data-theme` on `<html>`. It is the only place that runs before React, so a reload never flashes the wrong mode (R58). Wrapped in try/catch, so blocked storage falls back to light. |
| `frontend/src/lib/theme.ts` (new) | The mode logic and nothing else: `Theme` type (`"light" \| "dark"`), the storage key, `readStoredTheme()` (anything but `"dark"` is light, decision 11), `applyTheme(theme)` (sets the attribute and writes storage), `currentTheme()` (reads the attribute). Storage errors are caught. |
| `frontend/src/lib/useTheme.ts` (new) | A hook returning `[theme, toggleTheme]`, with the attribute as the source of truth, so the toggle and the charts agree. |
| `frontend/src/components/ThemeToggle.tsx` (new) | The sidebar button (R57): moon icon in light, sun in dark, labeled in visible text with the mode it switches to, and a tooltip that says the same. Native `<button>`, so keyboard works. |
| `frontend/src/components/Shell.tsx` | Render `ThemeToggle` at the foot of the sidebar. |
| `frontend/src/styles/tokens.css` | Keep every existing light value unchanged on `:root`. Add the tokens that are hardcoded today (focus ring, hover on the primary button, the destructive button, overlay, shadows, late-card ring, chart axis, grid, line, bar and cursor colors). Add a `:root[data-theme="dark"]` block that overrides the surface, ink, muted, ink-accent, soft-fill, control-border, column, hover, shadow and chart tokens. Stage fills and their text colors are not overridden (decision 12). |
| `frontend/src/styles/app.css` | Replace the 9 hardcoded colors (lines near 40, 215, 230, 234, 579, 810, 827, 1302, 1340) with tokens whose light values equal what is there now. Give `.side-inner` a `100vh` height so the toggle can sit at the foot of the sidebar (the sidebar's background is on `.side`, so light mode looks the same). Add `color-scheme` via a token so native controls, scrollbars and date pickers follow the mode. Any rule that only works on a light background (for example a white fill, a dark shadow) is fixed by token, never by a `[data-theme]` selector in this file. |
| `frontend/src/pages/Dashboard.tsx` | Chart colors (axis, grid, line, dot, bar, cursor, area gradient, tooltip) come from CSS variables, passed to Recharts as `var(--chart-*)` strings. SVG color attributes resolve `var()` in the browser, so charts follow the mode with no helper and no re-render. The hex values leave the file. |
| `docs/STATUS.md` | Add dark mode under "What's done" and note the AA numbers. |
| `docs/changes/dark-mode/` | The four screenshots (see Proof). |

The spec is already updated at Design, so it doesn't change here unless the contrast check forces a different accent (spec concern 5), in which case I update decision 12 and say so.

### Tests

| File | Change |
|---|---|
| `frontend/src/lib/theme.test.ts` (new) | Stored value handling and `applyTheme`. |
| `frontend/src/components/ThemeToggle.test.tsx` (new) | The button's label, icon and effect. |
| `frontend/src/styles/contrast.test.ts` (new) | Parses `tokens.css` and checks every text and surface pairing against AA in both modes. |
| `frontend/src/styles/tokens.test.ts` (new) | The "colors stay in one place" guard: no color literal in `app.css` or any `.tsx`. |
| `frontend/src/pages/Dashboard.test.tsx` | Add a check that the charts' colors follow the mode (existing file, one new test). |
| `e2e/theme.spec.ts` (new) | The toggle works, spans pages, and is remembered after a reload. |
| `e2e/screenshots.mjs` (new) | Not a test. A small Playwright script run by hand that saves the four screenshots. |

## Order of work

Each phase ends with `npm run check:quick` green, and light mode must still look the same.

**Phase 1: tokens only, no visible change.**
1. Move every hardcoded color in `app.css` and `Dashboard.tsx` into `tokens.css`, using the current light values. Add the `tokens.test.ts` guard first so it fails on the literals, then goes green as they move.
2. Open the dashboard and pipeline in Chrome and compare with `docs/look-check/3-dashboard-after.png` and `6-pipeline-after.png`. Nothing should differ (R61).

**Phase 2: the mode switch.**
1. `theme.ts` and `useTheme.ts`, with their tests written first.
2. The `index.html` script.
3. `ThemeToggle` and its place in `Shell`, with a few lines of CSS for it in the existing sidebar style.
4. Check by hand: toggling flips the attribute, a reload keeps it, bad stored values give light.

**Phase 3: the dark values.**
1. Write the dark block in `tokens.css` from the spec's Dark mode screens block: page `#04232E`, black panels, Sea Mist ink, a dimmer Sea Mist for muted text, deep tints behind lightened text for labels, a column color between page and panel.
2. Write `contrast.test.ts` first, listing the pairings: ink, muted, and each accent ink on panel, page and column; each label's text on its soft fill; each stage's `-on` color on its fill (with the two known exceptions listed by name); the Midnight text on the Sea Green button; the Delete button; chart axis text on panel. Tune the dark tokens until it passes at 4.5:1 (3:1 for large text and UI parts such as chart lines and focus rings).
3. Fix whatever still looks wrong by eye, by token.

**Phase 4: charts.** Wire the Dashboard to the `--chart-*` variables. Check the tooltip, grid, cursor and funnel in dark.

**Phase 5: walk every screen in both modes.** Dashboard, the three tables, the three record pages, the side panel with errors, the delete dialog and its "can't delete" variant, toasts, the pipeline mid-drag, empty states. Fix by token. The console stays empty.

**Phase 6: proof.** Write `e2e/theme.spec.ts`, run `screenshots.mjs`, update `STATUS.md`, run `npm run check` and `npm test`.

## Risks

- **Black panels on a `#04232E` page may look flat**, since panels have no outline and shadows barely show on dark. The spec follows the brand as given. If it looks flat at Phase 5, the options are a slightly lighter panel or a faint panel ring in dark only. Both change the brand or the "no outline" rule, so I stop and ask before doing either.
- **Light mode could shift by accident** while moving colors into tokens. Mitigations: Phase 1 changes no values, `tokens.test.ts` stops literals coming back, and the before/after screenshots in Phase 1 and 6 are compared.
- **Brand accents may fail AA on dark** (spec concern 5, and the dimmer Sea Mist is not defined by the brand). The contrast test finds this in Phase 3. If Sea Green or Marigold fail at full strength, decision 12 changes and I say so in the summary.
- **The two known white-on-Cerulean and white-on-Raspberry header failures** stay as the brand gives them. The contrast test lists them by name, so they are an explicit exception and no new one can slip in.
- **Flash of the wrong mode.** Setting the attribute from React is too late. Only the inline script in `index.html` is early enough, and the e2e test reloads and checks the attribute on first load.
- **Charts don't read CSS variables.** Recharts takes color props, but the browser resolves `var(--chart-*)` strings in SVG attributes, so charts update on a toggle by themselves. The Dashboard test checks the props use the tokens.
- **The inline script and tooling.** ESLint and Prettier don't lint a script inside HTML, so it is kept to a few lines and its logic mirrors `readStoredTheme()`. A test reads `index.html` and checks it uses the same storage key as `theme.ts`.
- **jsdom has no layout or computed `var()` values**, so the contrast check reads `tokens.css` directly rather than a rendered page, and the real rendering is proved by the e2e test and the screenshots.
- **The e2e database and storage.** The mode is in the browser, not the data, so `reseed` doesn't reset it. Playwright gives each test a fresh context, so tests don't leak into each other.
- **No new dependencies.** The moon and sun icons are in `lucide-react`, already installed.

## Proof

### Unit tests (Vitest)

- **`theme.test.ts`** (R58): nothing stored gives light; `"dark"` gives dark; `"light"`, an empty string and junk give light; storage that throws gives light and doesn't crash; `applyTheme("dark")` sets the attribute and stores `"dark"`; `applyTheme("light")` stores `"light"`.
- **`ThemeToggle.test.tsx`** (R57): in light mode it is named "Dark mode"; clicking it sets `data-theme="dark"` and renames it "Light mode"; clicking again returns to light; it can be activated with Enter and Space.
- **`contrast.test.ts`** (R60): every pairing listed in Phase 3 meets its ratio in light mode and in dark mode, with the two header exceptions asserted by name.
- **`tokens.test.ts`** (R61 and "colors in one place"): no hex, `rgb()` or `rgba()` literal appears in `app.css` or any component or page file, and every token the dark block overrides also exists in the light block.
- **`Dashboard.test.tsx`**: chart colors come from the active mode's tokens and change when the mode toggles.
- **`index.html` check**: the inline script uses the same storage key as `theme.ts`.

### End-to-end tests (Playwright, `e2e/theme.spec.ts`)

Each fails on any console error (R6), through the shared fixtures.

1. **Starts in light.** With empty storage, `<html>` has no dark attribute and the toggle is named "Dark mode" (R58).
2. **Toggle switches at once.** Click it: the attribute is `dark`, the page background is `rgb(4, 35, 46)`, a panel is black, and the toggle is named "Light mode", all without a reload (R57).
3. **It is on every page and the mode carries across them.** In dark, visit each of the five sections and one record page; the toggle is present on each and the page is still dark (R57, R59).
4. **It is remembered after a reload.** Switch to dark, reload, and the page is dark on first load, with the attribute set before the app renders (R58).
5. **It can be switched back, and the choice is remembered again.** Back to light, reload, still light.
6. **Keyboard.** Focus the toggle with Tab and switch with Space.
7. **A bad stored value gives light.** Set storage to junk, load, and the page is light.
8. **Dark covers dialogs and the board.** In dark, open the delete dialog and the side panel (both on a dark surface), and drag a card on the pipeline without errors (R59).

The existing end-to-end suites still run in light, so they also show nothing changed there (R61).

### Checks and screenshots

- `npm run check` passes (criterion 1): formatting, lint, complexity, types, secrets, tests with coverage of at least 80% in both backend and frontend.
- Four screenshots saved in `docs/changes/dark-mode/` by `e2e/screenshots.mjs` (criterion 3): `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png`. The light ones are also compared by eye with `docs/look-check/3-dashboard-after.png` and `6-pipeline-after.png` (R61), and the result is noted in `STATUS.md`.
- **By eye**, in Chrome at 1440 and 1024 px, both modes: every screen in Phase 5, checked against the spec, with an empty console.
