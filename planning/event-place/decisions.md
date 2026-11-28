# Decisions: round `event-place` (website side)

The owner's decisions for both repos are recorded in the monorepo, in `planning/event-place/decisions.md` and `design.md` §2. These apply here:
- **D1:** an event without dates is not on the map.
- **D4:** the monorepo's orchestrator runs this round.
- **D6:** the event suggestion input loses `address`; the API and the website deploy together.
- **D7:** FE-110 is fixed first, with `id` as the last sort key.
- **D8:** `fullAddress` holds strings only, and the postcode is sent as a string; `directions` holds at most 2000 characters.
- **D9:** event pins have a colour of their own, sent by the API, and the same shape as location pins; a click opens the event and flies the map to it.
- **D10:** while the owner is away, screenshots are checked by the orchestrator, committed on their own and reviewed by the owner later.

Decisions made in this round get the numbers `W1`, `W2`, … here.

### W1 Event pins follow the list's filter logic
- **What:** on a filtered map, event pins match the filter as the location list does: text AND terms (any term without `and=1`, every term with it), the text only when longer than 2 characters, and the reduced-visibility rule on the pin's term. The website asks `/geojson` for the event ids (two requests and their intersection for text with any term) and keeps the locations on `locationIds`.
- **Alternatives:** one `/geojson` request per filter and accept the API's "text OR terms" for events only.
- **Why:** events and locations on one map agree with each other and with the list; D8 says "as for locations", and the website's location filter has always been text AND terms.
- **Who:** orchestrator (owner away, design note WP3 O1), to confirm by the owner. **Kind:** rule. **Undo:** send one request.

### W2 The event pin popup shows the dates
- **What:** the popup of an event pin shows the title, the date or date range in Berlin time, and "Veranstaltung ansehen" / "View event".
- **Alternatives:** the title only, as for locations.
- **Why:** the API sends the first and last date for the popup (monorepo design §4.2), and a pin without a date tells the visitor little (D1).
- **Who:** orchestrator (design note WP3 O2), reviewed by the owner with the screenshots (D10). **Kind:** rule. **Undo:** drop the date line.

### W3 Event pins in tests are written by hand
- **Reversed by WP5 (owner request):** the monorepo seed now has own-place events and the world is re-recorded with them; the hand-written pins stay for the map page tests.
- **What:** WP3 adds event features to `/geojson` per test, in the API's shape; the recorded world is not re-recorded for WP3, because the monorepo seed has no event with an own place.
- **Who:** orchestrator. **Kind:** round. **Undo:** re-record after a seed change.

### W4 No own-place event in the seed this round
- **Reversed by WP5 (owner request):** the dev seed has own-place events, a host location and an accessibility-from-venue event; the recorded world holds them.
- **What:** the monorepo dev seed gets no event with an own place in this round. WP4's own-place cases are hand-written per test (jsdom clones of recorded events, mock overrides in serial browser projects). The world is re-recorded from `staging` HEAD for WP4's document changes only.
- **Alternatives:** a seed event "Event: own place" in the monorepo, then a re-record.
- **Why:** the seed feeds the monorepo's e2e, admin screenshots and seed tests; a seed change is a monorepo step of its own with a full gate. Recorded as a lead.
- **Who:** orchestrator. **Kind:** round. **Undo:** add the seed event in a later round.
