# Light and dark mode

Part of the Accountable spec. The overview and index are in `docs/spec.md`. 

## Decisions

11. **The theme is the user's choice, kept in the browser.** The choices are Light, Dark and System, and Light is the default. The choice lives in the browser's local storage, not the database, because it belongs to the browser and not to the data. It is applied before the first paint, so a reload never flashes the wrong mode. System follows the device's own dark mode setting and changes with it while the app is open. If the stored value is missing or not one of the three, the app shows light.
12. **Dark mode uses the brand's dark surfaces.** The page is `#04232E`, panels and cards are black, and ink is Sea Mist `#CDD8DB`. Panels have no outline, as in light mode, so the page and the panels are told apart by their fill alone. Sea Green and Marigold are used at full strength for small text on dark, since they pass there. Cerulean and Raspberry are lightened to pass AA, and Coral is used as is. Stage and status fills keep the brand's colors and text colors, so a stage looks the same in both modes. Pale fills behind darkened text become deep tints behind lightened text.

## Requirements

### Dark mode

- **R57** The user menu (R67) holds the theme choice: Light, Dark or System, as three radio items with the current one marked. The sidebar no longer has a toggle. The sign-in screen follows the stored choice too. The menu can be reached and used by keyboard, and a choice takes effect at once, without a reload. System follows the device's setting, and follows it again if the device changes while the app is open.
- **R58** Light is the default. The choice, including System, is kept in the browser and is still there after a reload or a restart (decision 11), and signing out does not clear it. On a reload the page never shows the wrong mode first.
- **R59** Every screen follows the mode: the shell, tables, forms, side panel, confirm dialogs, toasts and error messages, record pages, the pipeline, and the dashboard's charts, tooltips and funnel.
- **R60** Text in dark mode meets the same WCAG AA rules as in light mode (see Accessibility), apart from the exception already known. Focus rings stay visible, and color is still never the only signal.
- **R61** Light mode looks the same as it did before dark mode, apart from the top bar (R67) and the sidebar no longer having a toggle.

## Design

### Colors and modes

Every color the app uses is a token, defined once per mode in `frontend/src/styles/tokens.css`: the light values on `:root`, and the dark values under a `data-theme="dark"` attribute on the page's root element. Components, charts and dialogs read the tokens and never hold a color value of their own, so adding a mode or changing a color is a change in one file. The menu writes the choice (`light`, `dark` or `system`) to local storage and sets that attribute, resolving System from the device's setting, and a small script in `index.html` does the same before the app loads (decision 11). No library is added.

### Screens

**Dark mode.** The same layout in the brand's dark colors (decision 12).
- **Surfaces.** Page `#04232E`, panels, cards, dialogs and the side panel black, the pipeline's column background a shade between the two. Rows hover to a slightly lighter black, and control borders are a muted teal.
- **Text.** Sea Mist for ink, a dimmer Sea Mist for muted text, Sea Green for the current sidebar item, and Raspberry, Marigold and the other accents lightened for small text where they would fail AA. The Sea Green button keeps Midnight text.
- **Labels.** Status and stage labels are a deep tint of their color with lightened text.
- **Pipeline.** Column headers keep their stage colors and text colors, so the stages are as easy to tell apart as in light mode. Cards are black. A late card keeps its Raspberry ring and "Late" label.
- **Charts.** The Sea Green line and Cerulean bars keep their colors. Grid lines and axis text are muted Sea Mist, the tooltip is a black panel with Sea Mist text, and the funnel keeps the stage colors.
- **Dialogs and messages.** Confirm dialogs, the side panel, toasts, field errors and the Delete button follow the same surfaces and lightened accents.
