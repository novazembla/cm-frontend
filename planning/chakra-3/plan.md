# Plan: round `chakra-3`

Status: draft
Kind: upgrade
Branch: `chore/upgrade` (from `staging`)
Decisions: `planning/chakra-3/decisions.md` (`D1`…, each with its kind: rule, process or round)
Runbook: `docs/runbook.md`

## 1. Goal, non-goals, contract
- **Goal:** move the site from Chakra UI 2 to Chakra UI 3. Rebuild the theme as a Chakra 3 system. Replace the home-made UI pieces with Chakra 3 components wherever Chakra has one:
  - the place search (`FieldAutocomplete`) runs on Chakra's Combobox;
  - the calendar and the date picker run on Chakra's DatePicker;
  - the phone menu, quick search and consent banner run on Chakra's Dialog or Drawer, subject to Q3;
  - the small leftovers (spinner, loading bar, image uploader, global styles) follow Q3.
  
  **The design stays one to one (D1).** A screenshot difference is a defect of the step; only differences no visitor can see (anti-aliasing below one pixel, reported by name) go to the owner. What the site sends to the API stays the same.
- **Non-goals:**
  - no React 19 and no Next.js upgrade;
  - no dark mode;
  - the map and its MapLibre overlays stay as they are;
  - no new GraphQL documents;
  - no Prettier reformatting.
- **Contract that stays:** the rules in `docs/rules/contract.md`. GraphQL documents, their variables and the query sent by the place search stay unchanged.
- **Monorepo:** none.

## 2. Facts that overrule earlier assumptions
| Assumption | What the code / release notes say | Consequence |
|---|---|---|
| Chakra 3 needs React 19 | `@chakra-ui/react` 3.38.0 peers: `react >=18`, `@emotion/react >=11`. Its Ark UI 5.40 also peers on `react >=18` | No React step |
| A 2.x intermediate step helps | We have 2.10.9 and the latest 2.x is 2.10.10. Chakra publishes no bridge layer | One jump. It is made smaller by doing every change that is neutral between v2 and v3 first, on v2 (WP3) |
| The calendar needs its own library | Chakra 3.34 added `DatePicker`. It has `inline` (a calendar without an input), `locale`, `startOfWeek`, `min` and `isDateUnavailable` | `@h6s/calendar` and `@floating-ui/react` can go (WP6) |
| The autocomplete needs downshift | Chakra 3 has `Combobox`: `useListCollection`, a controlled `inputValue`, items rendered by us, `loading` (3.38) | `downshift` can go. `usePopper`, which the component uses today, does not exist in v3 anyway |
| The app uses Chakra modals and drawers | It uses none. The menu, the quick search and the consent banner are home-made (`react-focus-lock`, `react-remove-scroll`, `framer-motion`) | They move in WP7 (D4); the upgrade does not force it |
| Render checks are library-neutral | `test/browser/render/{shell,events,forms}.spec.ts` read `chakraTheme` in the v2 shape (`colors`, `fonts`, `styles.global`, `breakpoints`) | A plain token module both sides read (WP2) |
| Chakra's calendar renders like ours | Spike (3.38 in jsdom): a `grid` (not `table`) with `gridcell`s. Each day is a `div role="button"`. Past days become buttons with `aria-disabled` instead of plain text. The weekday header is `aria-hidden`. Arrow, Home, End and PageUp/PageDown keys work | A role change: owner decision (Q1). Our German day names stay through `translations.dayCell`; the visible markup (header text, day size, rings) is ours to style (D1) |
| The date field shows `30.3.2030` | Chakra's default with `de-DE` is `30.03.2030`, and `03/30/2030` with `en`. A `format` prop keeps any format | `format` keeps today's text; FE-609 follows Q1 |
| The place search keeps its roles | `combobox` moves from the wrapper to the input, which also gets `aria-activedescendant`. `listbox` and `option` stay. The list is as wide as the input with an 8 px gap by default. Clearing after a pick needs `selectionBehavior="clear"` | Role change: owner decision (Q2); FE-1501 is likely closed; no `Combobox.Trigger` (today there is no button) |
| `sx` → `css` works on Chakra 2 | Chakra 2 passes `css` raw to emotion, with no tokens or responsive values (`@chakra-ui/system` `toCSSObject`) | The `sx` conversion happens in WP4 |
| The theme can be ported as it is | `chakraToBreakpointArray` uses arrays (v3 accepts only objects). The `var(--chakra-colors-…)` references in layer styles and `.chakra-linkbox__overlay` in the global styles depend on names v3 changes | All three are rewritten on v2 first (WP3) |

## 3. Dependency map
| Package | Now | Target | Peer requirements | Blocks / blocked by |
|---|---|---|---|---|
| `@chakra-ui/react` | 2.10.9 | 3.38.0 (exact) | react ≥18, @emotion/react ≥11 | WP4 |
| `@emotion/react` | 11.14.0 (transitive) | 11.14.0, direct dependency | — | WP4 |
| `@chakra-ui/icons` | 1.1.7 | removed | peers on `@chakra-ui/system`, which v3 no longer provides | removed in WP3 (two chevrons → `react-icons/lu`) |
| `@chakra-ui/theme-tools` | transitive, imported but unused | import removed | — | WP3 |
| `@chakra-ui/cli` (dev) | — | 3.38.0 (exact), for `typegen` | its zod v3 dependency has an open advisory (#11059): check `npm audit` before adding | WP4, optional |
| `framer-motion` | 6.5.1 | removed: the drawer (WP8) and the phone menu and quick search (WP7) no longer use it | — | removed in WP8, after WP7 |
| `downshift` | 6.1.7 | removed | — | WP5 |
| `@h6s/calendar`, `@floating-ui/react` | 2.0.2, 0.26.2 | removed | — | WP6 |
| `@internationalized/date` | transitive via Ark | used through Chakra's re-exports only; a direct pin only if needed | — | WP6 |
| `react-focus-lock`, `react-remove-scroll` | — | removed (D4) | — | WP7 |
| `react-dropzone`, `sass` | — | removed (D4) | — | WP9 |
| `react-spinners` | 0.17.0 | stays (D4) | — | — |

## 4. Steps
Each step is one commit and leaves the tree green. Production steps run one after the other.

### WP0 Baseline, scopes, jsdom stubs
- **Kind:** groundwork
- **Changes:** none in production
- **Owns:** `scripts/test/bug-scopes.mjs`, `test/setup.ts`, `scripts/test/run-build.mjs` (new), `package.json` (script `test:build` only), and the D7 doc edits (`docs/runbook.md`, `docs/testing/README.md`, `.claude/agents/orchestrator.md`, `CLAUDE.md`, `docs/templates/`).
- **Build script (D7):** `npm run test:build` starts the monorepo's `e2e:serve-api` from a staging worktree and builds with explicit settings into its own folder. Smoke test: one run at the baseline.
- **Scopes and ID blocks:** `CURRENT_ROUND = "chakra-3"`; WP0 has no block. WPn (n ≥ 1) uses `block(15+n)`, i.e. WP1 = `block(16)` (FE-1601…1619, SEC-1601…1619), WP10 = `block(25)`; `test-rig` used up to block 15 (FE-1501).
- **Rule file:** D1 goes into `docs/rules/site.md` in this commit, together with the plan and decisions.
- **Harness:** `test/setup.ts` gets the stubs Ark UI needs in jsdom: `ResizeObserver`, `IntersectionObserver`, `Element.prototype.scrollIntoView` and `scrollTo`. Each is added only where it is missing, so the stub can never shadow a real implementation. Smoke test: one jsdom test that asserts the stubs exist.
- **Baseline (on the untouched tree, before the stubs):** `verify:step` counts and bug report; `npm run test:build` (D7); `npm ls` of every package in §3; `test:visual` once against the approved baselines (it must be clean, otherwise the later screenshot differences cannot be read) → `work/chakra-3-baseline/`.

### WP1 Tests first: behaviour at risk, on Chakra 2
- **Kind:** implementing (tests only)
- **Changes:** none in production
- **Owns:** new tests in the existing module folders (`test/embed/`, `test/events/`, `test/suggestions/`, `test/app-shell/`, `test/browser/<module>/`). New visual cases in `test/browser/visual/*.visual.spec.ts`.
- **Tests written first (green on today's code), jsdom unless a browser reason is named:**
  - **Place search** (`locationEmbedCodeSelect` on `pages/embed/create/select.tsx`, the only consumer, no twin file; English via locale):
    - an option is reached with ArrowDown and picked with Enter;
    - Escape closes the list;
    - the input is cleared after a pick;
    - two picks add up to two places;
    - no request below three characters;
    - the "not found" text is shown.
  - **Event filter calendar** (`events.tsx` on `pages/veranstaltungen/` and `pages/events/`, both `index` and `[filter]`):
    - the week starts on Monday;
    - the month heading follows the language;
    - the previous and next month buttons work;
    - days before today cannot be picked;
    - the picked day is marked;
    - the URL gets `customDate`. This is already pinned in a page test, so it is kept and not duplicated.
  - **Date picker in the event suggestion** (`suggest-event-dates.tsx` on `pages/veranstaltung-vorschlagen.tsx`):
    - it opens from the field;
    - Escape closes it and focus returns to the field;
    - a pick fills the field and the form value (already pinned, kept).
  - **Form controls** (suggest-location and suggest-event forms):
    - a field with an error has `aria-invalid`;
    - its message is linked through `aria-describedby`;
    - a checkbox, radio and switch each toggle through their label;
    - a required field is marked as required.
  - **Accordions** on the event and location filters: they open and close, and `aria-expanded` follows.
  - **Collapse** (`pages/index.tsx`, `event.tsx`): the hidden content is not reachable while closed.
  - **Copy buttons** (`useClipboard`): the text is copied and the button text changes.
  - **Overlays (D4).** Phone menu, quick search and consent banner, at behaviour level in page tests. The browser reason is focus and scroll lock. Each checks:
    - Tab stays inside while open;
    - Escape closes it, where it does so today;
    - focus returns to the opener;
    - the page behind cannot scroll.
    
    The existing assertions on `[data-focus-lock-disabled]`, `body[data-scroll-locked]` and `#menu > div` are rewritten at behaviour level with the same intent (runbook §10). This happens in the step that replaces the overlays, WP7, not here.
- **New screenshots (Q4),** taken on Chakra 2 and approved by the owner before WP3. They are listed in Q4.
- **Gate:** `verify:step`; passed = baseline + new tests.

### WP2 Theme values as plain tokens (on Chakra 2)
- **Kind:** groundwork (design note first)
- **Changes:** a new `theme/tokens.ts` holds the raw values as plain data, with no Chakra import: colours, fonts, breakpoints, radii, shadows, the text styles as responsive objects, and the global heading and body sizes. `theme/chakra.ts` builds the v2 theme from it. `theme/index.ts` exports both.
- **Owns:** `theme/*`; `test/browser/render/{shell,events,forms}.spec.ts` and their helper; they import `theme/tokens.ts` instead of `chakraTheme`.
- **Keeps:** every render check and screenshot unchanged. This is pure refactoring.
- **Test changes expected:** a setup change only. The render checks get their expected values from the token module; their assertions are untouched.
- **Closes:** none
- **Contract impact:** none
- **Gate:** `verify:step`; `test:visual` must show no difference.
- **Undo:** `git revert`

### WP3 Every change that works on both v2 and v3 (on Chakra 2)
- **Kind:** implementing
- **Changes:**
  - **Icons:** `@chakra-ui/icons` goes. Its two chevrons (`Calendar.tsx`) are copied with their exact SVG path into `components/ui/SVG.tsx`, so the calendar arrows stay pixel-identical (D1). `react-icons/lu` would change their shape.
  - **Unused import:** the `@chakra-ui/theme-tools` import is removed.
  - **Responsive values:** `chakraToBreakpointArray` is replaced by responsive objects.
  - **Variable references:** the `var(--chakra-colors-…)` references in layer styles become token references.
  - **More `--chakra-*` variables:**
    - `--chakra-radii-lg` in the four card files becomes the token (`borderRadius="lg"`, the same value in v2 and v3);
    - `--chakra-borders-1px` in `suggest-event-dates.tsx` becomes `1px solid`;
    - `--chakra-colors-blur-white` in `globals.scss` becomes a token reference;
    - the Firefox override in `LayoutFull.tsx` and `LayoutLight.tsx`, which writes `--chakra-colors-blur-*` through `style.setProperty`, moves to a CSS rule that does not depend on the variable prefix.
  - **Theme typos** (`cm.accentLights`, `wine.*`, `diplay` in `theme/components.ts`): reported with what each changes visibly. A visible one is a bug (§8); an invisible one is removed.
  - **`console.log(chakraTheme)`** in `pages/_app.tsx` is reported. Removing it changes nothing a visitor sees, but it is production code, so it goes to the owner as a cleanup.
  - **Link box:** `.chakra-linkbox__overlay` in the global styles becomes a project class set on `LinkOverlay`.
  - **Stack spacing:** `spacing` → `gap` on HStack (`ShareIcons.tsx`, `InlineLanguageButtons.tsx`).
  - **`useBoolean`** → `useState` (`FieldInput.tsx`).
  - **`usePopper`** → `@floating-ui/react` in `FieldAutocomplete.tsx`, as an interim measure. WP5 removes it again. This keeps the v3 jump free of the Combobox. Alternatives are in §7. Ledger: the `[BUG]` FE-1501 test (list alignment) must stay red **by assertion**, with the same measured gap; not by crash or timeout.
  - **`passHref`** goes.
  - **`variant="unstyled"`** (Calendar, QuickSearchForm, Footer) → explicit style props.
  - **`sx`** is **not** converted here: Chakra 2's `css` prop goes to emotion raw, with no token or responsive resolution, so the conversion waits for WP4 (codemod: `sx` → `css`). The spike confirms this (§2).
  - **Text styles** used but not defined (`heading`, `categoriesTourStop`, `""`) are reported, not invented. Each one is a bug if it changes what a visitor sees; otherwise it is removed.
- **Breaking changes handled:** every v3 removal that has a v2-compatible replacement. The list is checked against the v3 migration guide by the worker and the reviewer.
- **Owns:** `theme/*`, `components/**`, `pages/**`, `styles/globals.scss`, `package.json`, `package-lock.json` (icons removed).
- **Keeps:** all tests; all screenshots unchanged.
- **Closes:** none. A text style used but not defined that turns out to be a visible bug gets an ID from `block(18)`.
- **Contract impact:** none
- **Gate:** `verify:step`; `test:visual` with no difference.
- **Undo:** `git revert`; the lockfile goes back with it.

### WP4 The jump: Chakra 3.38, system, compound components
- **Kind:** groundwork (design note first: the system layout, the recipe pattern, how `cm` replaces `withDefaultColorScheme`, and the provider)
- **Changes:**
  - **Install:** `@chakra-ui/react` 3.38.0 and a direct `@emotion/react` 11.14.0.
  - **Codemod (D11):** not `codemod upgrade` (interactive, installs `next-themes` and snippets, skips `components/ui/`); named transforms, each with `--dry` first, as listed in the WP4 design note. Their output is reviewed file by file and not trusted.
  - **System (D11):** `theme/` becomes `createSystem(defaultBaseConfig, defineConfig({ disableLayers: true, preflight: false, conditions (v2 `hover`/`active`), { theme: { tokens, semanticTokens, textStyles, layerStyles, recipes, slotRecipes }, globalCss }))`, built from `theme/tokens.ts`.
  - **Light mode only:** without `next-themes`. The colour-mode settings go, and the system is light only.
  - **Provider:** `pages/_app.tsx` uses `<ChakraProvider value={system}>`. A new `pages/_document.tsx` is added only if server rendering needs it (the design note decides).
  - **`next.config.js`:** `experimental.optimizePackageImports: ["@chakra-ui/react"]`.
  - **Compound components:**
    - Accordion (`events.tsx`, `locations.tsx`; `allowToggle`/`allowMultiple`/`defaultIndex` → `collapsible`/`multiple`/`defaultValue`);
    - Table (`Calendar.tsx`, `suggest-event-dates.tsx`);
    - Checkbox and CheckboxGroup;
    - RadioGroup;
    - Switch;
    - `FormControl`/`FormLabel`/`FormErrorMessage` → `Field.*` (9 files);
    - InputGroup;
    - `Collapse` → `Collapsible` (`pages/index.tsx`, `event.tsx`);
    - `Portal`;
    - `VisuallyHidden`;
    - `LinkBox`/`LinkOverlay`;
    - `as={NextLink}` → `asChild`.
  - **Props:** `isX` → `x` (`disabled`, `required`, `invalid`, `checked`, `readOnly`); `icon=` on IconButton → children; `colorScheme` → `colorPalette`.
  - **Clipboard:** `useClipboard` → the v3 API.
  - **Breakpoints:** `useBreakpointValue` stays but takes the object form.
  - **Theme parts:** the v2 component configs (Accordion, Button, Checkbox, Radio, Switch, Input, Select, Textarea, Divider, Link, Heading) become recipes and slot recipes. The global styles become `globalCss`.
  - **Types:** `typegen` for custom tokens, if it is added (§3).
  - **Chakra 2 defaults in use** (grays, `red.400`, spacing, font sizes, transitions, shadow `lg` and others that v3 changes): the WP4 code map lists every one the code relies on, and the system pins each to its Chakra 2 value (D1). WP2 pins only `radii.lg`.
- **Breaking changes and how each is handled:** the worker's table, which maps every item of the v3 migration guide to a file or to "not used". The reviewer checks it against the diff.
- **Owns:** `theme/*`, `pages/_app.tsx`, `pages/_document.tsx` (new), `next.config.js`, `components/**`, `pages/**`, `package.json`, `package-lock.json`, `test/support/*` (provider only, if needed).
- **Keeps:** all tests except the setup changes below.
- **Test changes expected:**
  - setup only: a test that mounts a component without `renderApp` gets the v3 provider;
  - the FE-1501 `[BUG]` test (list alignment) stays and may be affected by the interim floating-ui code;
  - no assertion changes.
  - `sx` (24 files) → `css` or style props; `variant="unstyled"` → `unstyled` / explicit styles.
- **Closes:** none planned. FE-404 (duplicate id `menu`) and FE-1501 are watched: if one turns green as a side effect, it is read under runbook §8.
- **Contract impact:** none
- **Gate:** `verify:step`; `npm run test:build` (D7); `npm ls`; `test:visual`. The target is pixel-identical (D1): every difference is fixed in the step; the runner names any difference below one pixel for the owner.
- **Undo:** `git revert`. The lockfile goes back with it.

### WP5 Place search on Chakra's Combobox
- **Kind:** implementing
- **Changes:**
  - `FieldAutocomplete` keeps its props and its outside behaviour. Inside, it uses `Combobox` with `useListCollection`, its own filter switched off (the server filters), a controlled `inputValue`, and `loading`. It keeps the 350 ms debounce and the three-character minimum.
  - "Not found" becomes `Combobox.Empty`.
  - `downshift` and the interim floating-ui code go.
- **No default recipe (D11):** the system has no v3 recipes, so the step writes the Combobox slot recipe itself to match today's look.
- **Owns:** `components/forms/FieldAutocomplete.tsx`, `components/modules/locationEmbedCodeSelect.tsx`, `test/embed/*`, `test/browser/embed/*`, `package.json`, `package-lock.json`.
- **Closes:** FE-1203 (one request per word, D3); FE-1501 (list alignment), expected from the Combobox's same-width positioning. If FE-1501 stays red, the step fixes it.
- **Test changes expected:**
  - the `combobox` role moves from the wrapper to the input. That is a role change, so it is an owner decision (Q2);
  - the `form input` helper in `test/embed/location-search.test.tsx` keeps working;
  - option and listbox roles stay.
- **Contract impact:** none: the same `locationsSearchGQL` with the same variables.
- **Gate:** `verify:step`; `test:visual` with no difference (D1) in `select-creator-*` and the new highlighted-option and not-found shots.
- **Undo:** `git revert`

### WP6 Calendar and date picker on Chakra's DatePicker (Q1)
- **Kind:** implementing
- **Changes:**
  - **Event filter:** `DatePicker.Root inline`, with `startOfWeek={1}`, the page language as `locale`, and `min` = today. It replaces `Calendar.tsx`. The URL keeps `date=ownDate&customDate=YYYY-MM-DD`.
  - **Event suggestion:** a `DatePicker` with a popover replaces `DatePicker.tsx`. The form value stays a JS `Date`. The conversion from Chakra's `DateValue` lives in one helper with its own tests.
  - **Removed:** `@h6s/calendar` and `@floating-ui/react`, plus the unused `FloatingFocusManager` import in `suggest-event-dates.tsx`.
- **No default recipe (D11):** the step writes the DatePicker slot recipe itself to match today's look.
- **Owns:** `components/forms/{Calendar,DatePicker}.tsx` (removed or replaced), `components/modules/{events,suggest-event-dates}.tsx`, `test/events/*`, `test/suggestions/*`, `test/browser/events/*`, the visual specs of both, `package.json`, `package-lock.json`.
- **Closes:** FE-609 (date format follows the page language) and FE-1201 (begin and end follow the picked day), D2.
- **Test changes expected:**
  - **Role change (Q1):** `getByRole("table")` in `test/browser/events/calendar.spec.ts` E2-1 → `grid`; past days are found as `aria-disabled` buttons.
  - **Kept as they are:** the day button names ("Tag auswählen …") are our translation strings and stay. If Ark's grid sets its own names, they are an owner decision.
  - **Setup only, assertions untouched:** the `input[readonly]` selector, day buttons found by text, and `.Popover` in the visual spec.
- **Contract impact:** none: the same date variables and URL.
- **Gate:** `verify:step`; `test:visual` with no difference (D1) in every calendar and date-picker shot.
- **Undo:** `git revert`

### WP7 Phone menu, quick search and consent banner on Dialog/Drawer (D4)
- **Kind:** implementing
- **Changes:**
  - **Phone menu:** `MobileNav.tsx` → `Drawer`.
  - **Quick search:** `QuickSearchForm.tsx` and `QuickSearch.tsx` → `Dialog` or `Drawer`.
  - **Consent banner (D8):** `UserTracking.tsx` stays a non-modal banner in plain Chakra layout. No `Dialog`, no `aria-modal`, no focus trap and no scroll lock; same look, texts, buttons and cookie. A named region, early in the page order.
  - **Header buttons:** the `aria-expanded`/`aria-controls` buttons in `Header.tsx` keep their roles, names and ids.
  - **Removed:** `react-focus-lock` and `react-remove-scroll`.
  - **Animations:** the `framer-motion` animations of these three are replaced by Chakra's motion presets.
- **Note:** this step leaves `framer-motion` only in `MainContent.tsx`; WP8 removes the rest.
- **No default recipe (D11):** the step writes the Dialog/Drawer slot recipes itself to match today's look; zag needs `CSS.escape` in `test/setup.ts` (missing-only stub).
- **Owns:** `components/app/{MobileNav,QuickSearch,QuickSearchForm,UserTracking,Header}.tsx`, `test/app-shell/*`, `test/browser/shell/*`, the visual specs of both.
- **Test changes expected:** the library-detail assertions are rewritten at behaviour level, as listed in WP1. The header's ids and roles stay.
- **Closes:** FE-1610, FE-1611 (Chakra's Drawer/Dialog return the focus to the opener).
- **Test changes (D8):** S5-6 turned around (Tab leaves the banner); new: the page scrolls while the banner shows. The rule sentence goes into `docs/rules/site.md` in this commit.
- **Contract impact:** none
- **Gate:** `verify:step`; `test:visual` with no difference (D1), including the new phone-menu and consent-banner shots.
- **Undo:** `git revert`; the lockfile goes back with it.

### WP8 The drawer without framer-motion
- **Kind:** implementing
- **Why it can go:** the drawer (`components/app/MainContent.tsx`, `.motionDragContainer`) is a panel beside the map, not a modal, so it is no Chakra `Drawer`. framer-motion does three things in it, and none of them needs the library:
  - slide open and closed (`useAnimation` → `translateX`, 0.3 s);
  - follow a sideways finger swipe below 992 px. It opens past 30 px when closed, and on release decides at a quarter of the distance. It uses only the offset, with no speed and no spring, and a tap opens a closed drawer;
  - fade in the page content on route change (`AnimatePresence` + `motion.main`).
- **Changes:**
  - **Slide:** the position becomes a CSS `transform` with a `transition` of 0.3 s, switched off while a finger moves.
  - **Swipe and tap:** a small hook on Pointer Events (`pointerdown`/`move`/`up`/`cancel`, `touch-action: pan-y`) replaces `onPan`/`onTap` with the same thresholds. Vertical moves are left to the page.
  - **Fade:** the fade-in uses a Chakra animation token.
  - **Removed:** `framer-motion`.
- **Owns:** `components/app/MainContent.tsx`, a new hook under `hooks/`, `test/app-shell/main-content-drawer.test.tsx`, `test/browser/shell/drawer.spec.ts`, `package.json`, `package-lock.json`.
- **Keeps:** S7-1 to S7-9 (chevron, resize, tap, swipe left and right, vertical swipe), FE-803 and FE-804 red by assertion, and the new closed-drawer screenshots.
- **Test changes expected:** the `[BUG]` FE-412 test mocks `useAnimation`. It is rewritten to read the drawer's transform, with the same intent and the same expected distance (runbook §10, implementation-coupled → behaviour level).
- **Closes:** none
- **Contract impact:** none
- **Gate:** `verify:step`; `test:visual` with no difference (D1), including the closed-drawer shots.
- **Undo:** `git revert`; the lockfile goes back with it.

### WP9 Leftovers into Chakra (D4): loading bar, global styles, image uploader (last)
- **Loading bar:** `LoadingBar*.tsx` → `Progress`, or plain Chakra styles.
- **Image uploader:** `react-dropzone` → `FileUpload` (`FieldImageUploader.tsx`). The upload tests (`test/suggestions/uploads*.test.tsx`) are kept.
- **Global styles:** `styles/globals.scss` → `globalCss`, with `@font-face` in a plain CSS file. `sass` goes.
- **Closes:** none
- **Contract impact:** none
- **Gate:** `verify:step`; `test:visual` with no difference (D1).
- **Undo:** `git revert` (one commit per piece if the owner prefers to undo them separately)

### WP10 Final verification and handover
As runbook §4 steps 7 to 9. `npm ls` shows no `@chakra-ui/icons`, `downshift`, `@h6s/calendar`, `@floating-ui/react` or `framer-motion`, and none of the packages Q3 removed.

## 5. Harness changes and seams
| File | Change | Why | Smoke test that proves it |
|---|---|---|---|
| `test/setup.ts` | `ResizeObserver`, `IntersectionObserver`, `scrollIntoView` and `scrollTo` stubs, each only where missing | Ark UI (Combobox, DatePicker, Dialog) needs them in jsdom | one jsdom test that asserts they exist |
| `theme/tokens.ts` (production, WP2) | plain token values, no Chakra | the render checks need theme values that survive the change of theme shape | the render checks stay green with the same expected values |

## 6. Owner questions
The full text is in `work/chakra-3-questions.md`, and that file wins when they differ.

| # | Question | Recommendation |
|---|---|---|
| Q1 | Calendar: Chakra DatePicker, own month grid, or drop "own date"; also fix FE-609 and FE-1201? | Chakra DatePicker; fix both |
| Q2 | Place search on Combobox (role moves to the input); also fix FE-1203? | yes, and yes |
| Q3 | How far "everything into Chakra" goes | overlays, spinner, loading bar, scss, uploader yes; time field no |
| Q4 | New screenshots on Chakra 2 before the change | the full list |
| Q5 | Branch, ID blocks `block(16)`–`block(25)`, API for the build | stack on `chore/upgrade`; the owner names the API |

Defaults by analogy (applied unless the owner objects):
- exact pinned versions for what the round adds;
- route twins move together;
- one language per behaviour, German, plus one test per route pair in English;
- the `TimeField` mask stays;
- visible differences of under one pixel in screenshots are listed, not hidden by tolerance changes.

## 7. Orchestration
- **Order:** WP0 → WP1 → … → WP10, one after the other.
  - Tests and the v2-compatible preparation come before the jump.
  - The component swaps come after it, because Combobox and DatePicker exist only in v3.
  - WP5 and WP6 have disjoint owned paths apart from `package.json`, but both install, so they run one after the other.
- **Alternative for WP3/WP5:** skip the interim floating-ui change and move `FieldAutocomplete` to the Combobox inside WP4. That saves one small detour but makes the riskiest step bigger. Not recommended.
- **Run alone:** WP0 and WP3 to WP9: every step that installs, removes or builds.
- **Agents:**
  - `worker` per step;
  - `design-note` before WP2 and WP4, each starting from a Sonnet code map;
  - one `reviewer` per step;
  - a `runner` for screenshot differences and logs.
  
  The worker briefs for WP4 to WP8 name the Chakra 3 migration guide and the component docs (Combobox, DatePicker, Dialog, Drawer, Field, Accordion, Collapsible) as required reading. The project skills `chakra-ui-migrate` and `chakra-ui-refactor` are pointed to.
- **At most** one working agent at a time on production steps; WP1 may run two test-writing agents (jsdom and page tests) in disjoint folders.

## 8. Definition of done
- [ ] every step committed, each with its closed IDs in the message
- [ ] `npm run verify:step` RESULT OK, 0 regressions; bug report = baseline − closures + new bugs
- [ ] `check-bugs --final`, `security-view --check`, `npm run test:build`, `npm ls`
- [ ] `test:visual`: every changed screenshot approved by the owner
- [ ] every test change classified and on the handover review list
- [ ] every **rule** decision is in `docs/rules/`, every **process** decision in the runbook or an agent definition; `docs/architecture.md` describes the Chakra 3 system
- [ ] handover written from `docs/templates/handover.md`
