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
