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
