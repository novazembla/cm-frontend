# Decisions: round `chakra-3`

### D1 The design stays 1:1
- **Kind:** rule
- **What:** The Chakra 3 migration and every component swap (Combobox, DatePicker, Dialog/Drawer and any other piece moved into Chakra) must reproduce today's design one to one. A difference in a screenshot counts as a defect of the step and is fixed. It is not accepted. The only differences the owner can approve are ones no visitor can see: anti-aliasing below one pixel, which the runner reports by name.
- **Alternatives:** accept Chakra 3's default look where it differs; a native `<input type="date">` for the calendar. Both are rejected, because they change the look.
- **Why:** the owner's statement at planning (2026-11-26): "1:1 match of the existing design is expected."
- **Who:** owner
- **Undo:** a new owner decision; the rule sentence in `docs/rules/site.md` is edited with it.
- **Rule file:** a "Design" section in `docs/rules/site.md` ("A library or component change keeps the look one to one; screenshots are the proof"). Added in WP0's commit together with the plan.

### D2 The calendar moves to Chakra's DatePicker; FE-609 and FE-1201 are fixed with it
- **Kind:** rule
- **What:**
  - The event-filter calendar (inline) and the event-suggestion date picker (popover) use Chakra's `DatePicker`, styled to today's look (D1). `@h6s/calendar` and `@floating-ui/react` go.
  - The calendar's accessibility roles change to the grid pattern: `grid`, `gridcell`, and day buttons with `aria-disabled` for past days. Arrow, Home, End and PageUp/PageDown keys move between days.
  - Our own day names and the `30.3.2030` format stay.
  - The date field follows the page language (FE-609), and begin and end follow the picked day (FE-1201).
- **Alternatives:** keep our own month grid without `@h6s/calendar`; drop "own date" from the filter; a native date field (ruled out by D1).
- **Why:** two libraries go, keyboard use improves, the look stays, and both bugs sit in the code being replaced.
- **Who:** owner (Q1)
- **Undo:** revert WP6.
- **Rule file:** `docs/rules/site.md`, section on accessibility: the calendar follows the ARIA grid pattern. Written in WP6's commit.

### D3 The place search runs on Chakra's Combobox; FE-1203 is fixed with it
- **Kind:** rule
- **What:**
  - `FieldAutocomplete` keeps its props and what it sends to the API, and runs on Chakra's `Combobox` inside.
  - The `combobox` role sits on the input, following ARIA 1.2.
  - One request per word, not per keystroke (FE-1203).
  - `downshift` goes.
- **Alternatives:** the Combobox without the FE-1203 fix; keep downshift with floating-ui.
- **Why:** `usePopper` does not exist in Chakra 3; the role move is an accessibility gain.
- **Who:** owner (Q2)
- **Undo:** revert WP5.
- **Rule file:** none beyond D1. The request rule goes into `docs/rules/site.md` only if WP5 states a rule there.

### D4 How far "everything into Chakra" goes
- **Kind:** round
- **What:** the following move into Chakra:
  - the phone menu, quick search and consent banner (Drawer or Dialog), which removes `react-focus-lock` and `react-remove-scroll`;
  - the loading bar;
  - the image uploader (`FileUpload`, which removes `react-dropzone`);
  - the global scss (`globalCss`, which removes `sass`).
  
  The loading spinner stays on `react-spinners`. The time field stays as it is. `framer-motion` goes (drawer WP8, overlays WP7).
- **Alternatives:** the spinner on `Spinner` as well; the time field native.
- **Who:** owner (Q3)
- **Undo:** revert the step concerned.

### D5 New screenshot baselines on Chakra 2 before the change
- **Kind:** round
- **What:** the full list of Q4 is added in WP1 on Chakra 2, minus nothing. The owner approves the baselines before WP3.
- **Who:** owner (Q4)
- **Approved:** the owner approved all 26 new baselines of WP1 on the review page, 2026-11-26.
- **Undo:** none needed.

### D6 Branch and ID blocks
- **Kind:** round
- **What:** the round stacks on `chore/upgrade`, above the unmerged test-rig commits. WPn uses `block(15+n)`: WP1 = `block(16)` … WP10 = `block(25)`. WP0 has no block.
- **Who:** owner (Q5)

### D7 Builds never use the API in `.env*`
- **Kind:** process
- **What:**
  - The gate's production build (the main page-test pass, against the mock API) is the build check of every step.
  - `npm run test:build` (new, `scripts/test/run-build.mjs`) builds against a throwaway API started from a monorepo staging worktree (`e2e:serve-api`, port 4599). Every setting is passed on the command line, so `.env*` never takes effect. It runs at the baseline, after the core-stack step (WP4) and at final verification, alone and under the test-rig lock.
  - `npm run build` against `.env.local` is not used in rounds.
- **Alternatives:** `npm run build` against a development API named by the owner.
- **Why:** no external API in any check; the same, repeatable build in every round.
- **Who:** owner (2026-11-26), on the orchestrator's recommendation
- **Undo:** revert the runbook §12 text and the script.
- **Where:** `docs/runbook.md` §4, §11, §12, §14; `.claude/agents/orchestrator.md` §3; `docs/testing/README.md`; `CLAUDE.md`; `docs/templates/`. These are committed together with the script in WP0.

### D8 The consent banner blocks nothing
- **Kind:** rule
- **What:**
  - The consent banner is optional and non-blocking. It does not lock the page's scroll and does not keep the focus. It is not modal: no `aria-modal`, no focus trap, and the page behind it stays usable by mouse, touch and keyboard.
  - The banner keeps its look (D1), its texts, its two buttons and the cookie `cm-allow-tracking`. Tracking still loads only after "yes".
  - Escape may still close it without storing a choice (S5-8).
  - It moves to plain Chakra layout, not to `Dialog`.
  - Screen-reader users still find it first: it is a named region (e.g. "Cookie-Einstellungen" / "Cookie settings") and stands early in the page order. Both buttons are reachable by Tab, with no trap. `aria-modal` is not set for screen readers only either: the owner chose the non-modal banner over a lock for screen readers alone (2026-11-26), because `aria-modal` may only be set where the page behind is really blocked.
- **Alternatives:** a modal `Dialog` with scroll lock, matching today's `aria-modal`; today's state (focus trap, page scrolls).
- **Why:** the owner's answer to Q6 (2026-11-26): "Can't it be optional. but not block any functionality, scrolling or focus-lock".
- **Who:** owner (Q6)
- **Undo:** a new owner decision; revert the WP7 part and the rule sentence.
- **Rule file:** `docs/rules/site.md`, "Tracking needs consent": the banner asks but blocks nothing. Written in WP7's commit.
- **Test changes:** in WP7, S5-6 ("the banner keeps the focus: tabbing does not leave it") is turned around: Tab leaves the banner and reaches the page. A new test checks that the page scrolls while the banner is shown. Both are owner-approved assertion changes under this decision.

### D9 Small bugs are fixed directly by the agent that finds them, red to green
- **Kind:** round (standing practice, also written into `.claude/agents/worker.md`)
- **What:** an agent that finds a small bug with a narrow, obvious fix (for example a missing accessible name) fixes it in the same step: the `[BUG]` test first, red by assertion, then the fix, green; the `[BUG]` prefix and ID leave the title and the entry leaves `docs/known-bugs/`. A fix that needs a design or behaviour decision, a contract change, or touches a component a later step replaces (FE-1610, FE-1611 → WP7) is recorded and reported instead.
- **Catch-up:** FE-1601 (the place search field has no accessible name) was recorded in WP1 under the old practice; it is fixed after WP2 in `FieldAutocomplete` by wiring the label through the combobox's label props; the fix carries over to the Combobox in WP5.
- **Who:** owner (2026-11-26: "please red-and-green smaller bug fixes like a missing accessibility name directly", "by the reporting agent")
- **Undo:** `git revert` of the fix commit.

### D10 WP3 clean-ups (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover)
- **What:**
  - theme typos and undefined text styles with no visible effect are removed; one with a visible effect is kept as it is and recorded as a bug (D1: the look stays 1:1);
  - `console.log(chakraTheme)` in `pages/_app.tsx` is removed (development only, no visitor effect);
  - unused imports in `theme/` are removed;
  - the unitless radii (`"100"`, `"70"`, `"20"`) are not touched in WP3 and are checked in WP4.
- **Who:** orchestrator, under the owner's instruction of 2026-11-26 to work without blocking questions
- **Undo:** `git revert` of the WP3 commit, or restore a single line.

### D11 The Chakra 3 system starts from the base config; WP4 details (provisional)
- **Kind:** round, plan amendment (provisional: the owner reviews it with the handover)
- **What:**
  - `createSystem(defaultBaseConfig, …)` with `disableLayers: true`, `preflight: false`, the v2 `hover`/`active` conditions, the whole Chakra 2 foundations as tokens under `theme/tokens.ts`, and the v2 reset and global styles in `globalCss`, so no v3 default value can reach the page (D1);
  - recipes are the Chakra 2 resolved styles; no `colorPalette` mechanism;
  - named codemod transforms instead of `codemod upgrade`;
  - IconButton becomes a project wrapper, CheckboxGroup and InputGroup are not used, `Img` → `chakra.img`;
  - `aria-required="true"` stays on required inputs (a WP1 test pins it), set explicitly;
  - Accordion and Collapsible keep the v2 animation timings (0.3 s open, 0.2 s close) through recipe keyframes;
  - WP5–WP7 write their own Combobox, DatePicker, Dialog and Drawer recipes;
  - one worker for WP4 (plan §7).
- **Why:** the design note `work/chakra-3/design-wp4.md` (round scratch) found that `defaultConfig`, cascade layers and v3 preflight change rendered values; D1 requires the look to stay 1:1.
- **Who:** orchestrator, under the owner's instruction of 2026-11-26 to work without blocking questions
- **Undo:** revert the WP4 commit.

### D12 A text missing in the page language falls back to a language that has it
- **Kind:** rule (`docs/rules/site.md` is edited in the fix commit)
- **What:** `getMultilangValue` (`hooks/useAppTranslations.ts`) returns the value in the page language; if that is empty, the default language; if that is empty too, the first non-empty value of any other language. Only when no language has a value does it return what it returns today. The same rule holds for its copies `getMultilangHtml` (same file; the "translation coming soon" note, which exists in both languages, is shown with any fallback where it is asked for), `components/ui/MultiLangValue.tsx` and `components/ui/MultiLangHtml.tsx`. Found through the owner's WP3 review: in the select creator's place search a place with only an English title showed as an empty first option on German pages.
- **When:** a small fix commit right after WP4 (red test first, D9), before WP5.
- **Who:** owner (2026-11-26, "just make the existing language the fallback")
- **Undo:** `git revert` of the fix commit.

### D13 WP4 build and animation details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover)
- **What:**
  - `tsconfig.json` `moduleResolution` goes from `node` to `bundler`: Chakra 3's types resolve only through package `exports`;
  - panels animate only once the page has set `data-animations` on `<html>` (set where `document.getAnimations` exists, i.e. every current browser); where no animation can end (jsdom) they switch at once instead of waiting forever for `animationend`;
  - a project `Button` wrapper keeps the Chakra 2 behaviour that a call site's `_hover`/`_focus`/`_active` replaces the theme's state style instead of layering onto it.
- **Why:** WP4 worker's judgement calls; each keeps the look and behaviour of Chakra 2 (D1) without changing a test.
- **When:** WP4.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP4 lines concerned; the `tsconfig` one only together with Chakra 3.

### D14 Small layout shifts of a library change may be approved
- **Kind:** rule (`docs/rules/site.md` › Design is edited in the WP4 commit); amends D1
- **What:** screenshots are still compared exactly. The owner may approve a difference that moves or resizes an element by up to about 3 px when colours, fonts, texts and icons stay the same and nothing wraps, overlaps or is cut off. A different colour, font, size step or text, a changed line break, hidden or overlapping content, or any change in roles, names or focus stays a defect. Approved differences become the new baseline and are listed in the handover.
- **Why:** an exact 1:1 match of Chakra 2 and 3 costs hours per step for differences no visitor notices.
- **When:** from WP4 on.
- **Who:** owner (2026-11-26, "I could clear a 3px jump"); the bounds are the orchestrator's proposal, the owner may adjust them.
- **Undo:** revert the `site.md` paragraph; D1 applies again.

### D15 Steps after WP4 use a short step check; the full suite runs in WP10
- **Kind:** round (practice; the runbook is updated when the round closes)
- **What:** the step check of D12-fix and WP5–WP9 is `npm run typecheck && npm run lint && TZ=Europe/Berlin npm test`, then one main-pass page-test run (`npm run test:browser -- --pass main <files>`) of the step's own spec files plus the core files: `content/home`, `content/location`, `content/tours`, `content/tour-stops`, `events/list`, `events/detail`, `map/filters`, `forms/validation`, `shell/quick-search`, `shell/menu`, `shell/language`, `shell/consent`, `shell/errors`, `embed/creators` (all under `test/browser/`), then `CM_VISUAL=1 npx playwright test <visual files of the pages the step changes>`. `[BUG]` tests, the dev pass, the other page tests and all 116 screenshots run in WP10's full `verify:step` + `test:visual`.
- **Why:** a full step check takes about 20 minutes; the owner asked for the short check (2026-11-26).
- **Risk:** a breakage outside the step's and the core files is found only in WP10; then the commits of WP5–WP9 are bisected.
- **Who:** owner (2026-11-26, "use the expedited step verification for the further steps").
- **Undo:** use `verify:step` per step again.

### D16 The owner approves the 13 changed screenshots of the D12 step
- **Kind:** round (screenshot approval)
- **What:** the 13 shots of the D12 gate become the baselines: the three `select-creator-*` shots (list aligned since FE-1501, place 92 titled), `quick-search` desktop, `karte` in five bands, `karte-real-style` desktop and mobile, `drawer-closed-chevron` desktop and tablet-landscape (the English-only location's card now shows on German pages). Copied from the approved PNGs of that run, not re-shot.
- **Who:** owner (2026-11-26, "all screens look great. all changes are approved")
- **Undo:** `git revert` of the baseline commit.

### D17 WP5 details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover)
- **What:**
  - `createListCollection` in `useMemo` (not `useListCollection`); the list stays out of the DOM while closed (`lazyMount`, `unmountOnExit`), so the jsdom tests wait one frame for it to leave (`waitFor`, setup only; the list is `hidden` at once for visitors);
  - blurring the place search with an option highlighted keeps the typed text (downshift wrote the highlighted label into the field without picking it);
  - the English screen-reader announcements of the result count on German pages are recorded as FE-2001, not fixed (they need new texts in both locales).
- **Why:** design note WP5 and its review; the look and the pinned behaviour stay as before.
- **When:** WP5.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP5 commit.

### D18 WP6 details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round, plus two rule sentences in `docs/rules/site.md` (the calendar follows the ARIA grid pattern, D2; dates on English pages are British, DD/MM/YYYY) committed with WP6
- **What:**
  - the date field is named by its column label ("Datum"/"Date"), as FE-1601 named the place field;
  - Ark's extras are accepted: one Tab stop per calendar, a live region announcing the pick, a popover without a focus trap;
  - a click on a next-month day turns the calendar to that month (library default);
  - past days, including the previous month's days in the first row, are disabled day buttons (`aria-disabled`) instead of plain boxes; one assertion checks both 28s of the March 2030 grid;
  - FE-609's expected value is "28/03/2030" (the test's old "3/28/2030" contradicted its own entry); the English form's screenshot shows the British date and awaits the owner's approval;
  - no `min` (past days come from `isDateUnavailable`); the browser's time zone; a `CSS.escape` stub only where jsdom lacks it.
- **Why:** design note WP6, its answers and its review; look and URL unchanged.
- **When:** WP6.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP6 commit.

### D19 Numeric dates on English pages are DD/MM/YYYY
- **Kind:** rule (`docs/rules/site.md` › Languages; confirms the sentence WP6 wrote under D18)
- **What:** a date shown as numbers on an English page reads DD/MM/YYYY (28/03/2030); German pages keep the German form (28.3.2030). The suggestion form's date field (WP6), the event list, the event cards and the event page already follow it; no code change. The English form's screenshot with 28/03/2030 becomes its baseline.
- **Who:** owner (2026-11-26: first "DD.MM.YYYY", corrected minutes later to "sorry, use slashes")
- **Undo:** change the `site.md` sentence and `components/forms/calendarDay.ts › formatDayForField`.

### D20 WP7 details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover)
- **What:**
  - the phone menu and the quick-search panel are `role="dialog"` with their existing names and `aria-modal="false"`; they keep the focus trap, the scroll lock and Escape, and give the focus back to the opener (the toolbar's close button lies outside the panel, which `aria-modal="true"` would hide from screen readers);
  - the consent banner is a `region` named by its existing title ("Nutzungsverlauf"/"Usage statistics"), with no focus lock; Escape still closes it without storing a choice;
  - the toolbar crossfade uses the theme's fade keyframes with the same 0.3 s and the same easing.
- **Why:** design note WP7, its answers and its review.
- **When:** WP7.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP7 commit.

### D21 WP8 details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover and tests the drawer by hand after WP8)
- **What:**
  - the drawer's gestures come from `hooks/usePanGesture.ts` with framer-motion 6's thresholds; a second finger does not start a gesture, and a new first touch ends a session whose end event got lost;
  - the slide and the fade keep 0.3 s and framer's ease-in-out as a CSS `linear()` curve; Safari below 17.2 falls back to `ease`; the fade starts at first paint instead of after hydration;
  - FE-2301 (a perfectly horizontal right swipe leaves an open drawer open) is recorded, not fixed: fixing it changes gesture behaviour (owner decision); Class A11Y as FE-412 and FE-803.
- **Why:** design note WP8, its answers and its review.
- **When:** WP8.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP8 commit.

### D22 WP9 details (provisional, taken by the orchestrator while the owner asked for no blocking questions)
- **Kind:** round (provisional: the owner reviews it with the handover)
- **What:**
  - the loading bar keeps its DOM and ARIA (no `progressbar` role: a feature idea, not a bug);
  - the global Sass rules move into the Chakra system ahead of the reset, the font faces into `styles/fonts.css`; `sass` leaves the dependencies;
  - the upload zone is a `button` named by its field's label (it was a nameless tab stop; fixed red→green under D9 and listed in the handover as a role change);
  - FE-2401 (two dropped files give a red zone with no text) is recorded, not fixed: the fix needs new texts in both languages;
  - three commits, one per piece.
- **Why:** design note WP9 and its answers.
- **When:** WP9.
- **Who:** orchestrator (2026-11-26), provisional.
- **Undo:** revert the WP9 commits.
