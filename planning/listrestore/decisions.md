# Decisions: round `listrestore`

### D1 Lists keep their place on the way back
- **Kind:** rule (goes into `docs/rules/site.md` with the WP2 code)
- **What:** going back or forward to the event list or the map's location list shows the items loaded before and the clicked item at its old place; kept per history entry, not in the address.
- **Alternatives:** the page count in the address (shareable, changes the address rules).
- **Why:** owner's choice; the address stays as it is.
- **Who:** owner, 2026-11-29 (chat)
- **Undo:** revert the WP2 commit and the rule paragraph.

### D2 Restore in requests of at most 300 items
- **Kind:** rule
- **What:** the restore loads the items again with the same documents, in `pageIndex`/`pageSize` batches of at most 300; nothing past the loaded count.
- **Alternatives:** one request of any size (option A unbatched); one request per page of the list (option B).
- **Why:** owner: the live data holds more than 1000 locations, so the API must not be asked for all of them at once; fewer requests than option B.
- **Who:** owner, 2026-11-29 (chat)
- **Undo:** change the batch limit in the planner.

### D3 Fix now; re-record and re-shoot after the monorepo's seed change
- **Kind:** round
- **What:** the fix runs as this round; the test world is recorded again from the `staging` commit of the monorepo's seed change (feature locations renamed `AAA Location: …`), every screenshot is shot again, the changed ones go to the owner.
- **Who:** owner, 2026-11-29 (chat)
- **Undo:** none needed.

### D4 Only back and forward restore; a reload and a fresh visit start at page 1
- **Kind:** rule (part of the D1 paragraph in `docs/rules/site.md`)
- **What:** the list is restored only when the visitor returns to its history entry with back or forward. A reload, a menu click or a link starts at the first page and the top of the list, also when Apollo still holds a longer list in memory.
- **Alternatives:** a reload restores too (`sessionStorage` would allow it); a fresh visit keeps the cached list.
- **Why:** owner: a reload needs to restore only if the address held the page or scroll state, and it does not; a new visit starts fresh.
- **Who:** owner, 2026-11-29 (owner questions Q2, Q3)
- **Undo:** drop the navigation-type check.

### D5 Defaults by analogy
- **Kind:** round
- **What:** the anchor is the last clicked item, else the old scroll position; the list shows its loading state while the batches load; a failed restore request falls back to the first page and the normal error message.
- **Who:** owner, approved with the plan on 2026-11-29

### D6 Infinite scroll on the event list and the map's location list, up to 500 items
- **Kind:** rule (goes into `docs/rules/site.md` with the code)
- **What:** the next page loads by itself when the end of the list (not the end of the page: the footer under the list is tall) comes near the viewport, until the list holds 500 items; after that, the "load more" button loads further pages.
- **Alternatives:** stop after a few pages; endless loading.
- **Why:** owner's request; the cap keeps the footer reachable and the restore (D2) bounded.
- **Who:** owner, 2026-11-29 (owner questions Q4)
- **Undo:** remove the observer; the button stays.

### D7 The "load more" button stays for non-visual use
- **Kind:** rule (`docs/rules/site.md`, accessibility)
- **What:** while the list loads by itself on scrolling, the button is hidden on screen but stays in the accessibility tree; it becomes visible when it gets keyboard focus. Without scroll detection (no `IntersectionObserver`) and after the automatic limit (D6), it is shown. New items are announced to screen readers.
- **Alternatives:** always visible; removed.
- **Why:** owner: hide it where the browser can detect scrolling, keep it for non-visual interfaces; a focused element must be visible.
- **Who:** owner, 2026-11-29 (owner questions Q5)
- **Undo:** show the button always.

### D8 WP1, WP2 and WP3 as one step
- **Kind:** round
- **What:** the red tests, the restore and infinite scroll are gated and committed together; the red proof of the WP1 tests is the worker's runs on the unchanged code (11 `[BUG]` tests failing 3 of 3 by assertion), not a separate gate.
- **Why:** owner: three full gates take too long.
- **Who:** owner, 2026-11-29
