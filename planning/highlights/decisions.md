# Decisions: round `highlights`

### D1 A highlight without a point is left out (rule)
- **What:** a homepage highlight without finite coordinates is not drawn on the map and does not move it. This covers a location without coordinates, an event with no venue and no own place, and a tour whose first stop has none. `panTo`/`moveTo` of the map ignore a missing point for every caller, and the highlight layer draws none (Q5).
- **Alternatives:** events only.
- **Why:** the map went to the corner of its bounds (Baitz) for a location without coordinates.
- **Who:** owner, 2026-11-29 (Q1 a, Q5 a).
- **Undo:** revert WP1.

### D2 The map's switching point stays (round)
- **What:** while a card without a point is active, the map stays on the previous card's place. The next card moves it when it becomes active, as today.
- **Who:** owner, 2026-11-29 (Q2 b).

### D3 All highlights with a point stay drawn (rule)
- **What:** the map draws every highlight that has a point, all at once, as today.
- **Who:** owner, 2026-11-29 (Q3).

### D4 An event highlight at its own place (rule, contract)
- **What:** an event highlight with an own place is highlighted at that place, in the colour of its own pin; without one, at its venue. The API adds `hasOwnPlace`, `lat` and `lng` to the event entries of `homepage.highlights` (monorepo partner change; the website reads the fields only when present, so either side can be deployed first).
- **Alternatives:** venue only; own place in a later round.
- **Who:** owner, 2026-11-29 (Q4 a).
- **Undo:** revert WP2. The API's extra fields do no harm.

### D5 The phone carousel's first card moves the map like the desktop list (rule)
- **What:** the phone carousel's active index starts at -1, as the desktop one does. Scrolling back to card 1 after a card without a point moves the map to card 1. This is part of the rule "Homepage highlights on the map".
- **Alternatives:** keep 0 and document the difference between the layouts.
- **Why:** found in review once the Baitz jump no longer hid it; the rule (D2) applies to both layouts.
- **Who:** orchestrator, 2026-11-30, while the owner was away; to confirm at the handover.
- **Undo:** revert the line in `pages/index.tsx` and H2-7.

### D6 A re-centring keeps the last card's place (rule)
- **What:** when the homepage centres the map again (the mission statement opens or closes, the window crosses a breakpoint), the map goes to the place a card last moved it to, not to the first view. Before any card has moved it, the first view stays.
- **Alternatives:** reset the active card; leave it.
- **Who:** owner, 2026-11-30 (Q6 a).
- **Undo:** revert WP3.

### D7 Outside every card, the last active card stays (rule)
- **What:** on the list from 720 px, a scroll position where no card is in the window (above the first card, below the last, the footer) keeps the last active card. It no longer counts as the first card.
- **Alternatives:** leave it.
- **Who:** owner, 2026-11-30 (Q7 a).
- **Undo:** revert WP3.

### D8 A language switch opens the homepage again (rule)
- **What:** switching between `/` and `/en` keeps the page mounted, but the homepage treats it as a new opening: the remembered card and place are reset, and the map goes to the first view.
- **Alternatives:** keep the last card's place across the switch.
- **Why:** after the switch the page stands at the top, so the first view matches what the visitor sees.
- **Who:** orchestrator, 2026-11-30, from the WP3 review; to confirm at the handover.
- **Undo:** revert the reset in `pages/index.tsx`.
