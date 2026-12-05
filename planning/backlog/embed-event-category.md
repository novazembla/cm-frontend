# Backlog: event embed for event categories (e.g. "Lange Nacht der Bilder")

Status: backlog, not planned. The owner brought the requirement in the partner round `event-place` (2026-11-28). It also holds the hand-picked case (section "Later: hand-picked events").

## The requirement
- An embed code for event categories, for example "Lange Nacht der Bilder", so event categories become a filter of the embed.
- The embed goes on the event's own website. It is an event listing with a map: the list shows the events of the chosen categories, and the map shows only the venues of the listed events. Today a visitor can leave the embed for the full map with all points.
- Later ideas: an embed code creator for events, and a listing mode for location and event embeds.

## Decided by the owner
- **No filter panel:** the embed lists the events of the chosen categories without a filter panel.
- **Map points come from the listed events:** every point on the map is the venue of a listed event (its linked location), or, for an event with its own place, that place. A location without a listed event is not on the map.
- **Logo stays, no header bar:** the logo is part of the content column; there is no full header bar.
- **Event details open in the embed,** not in a new tab. This belongs to the listing mode.
- **Several categories:** the creator allows choosing more than one. An event shows when it has any of the chosen categories.
- **Events without a point stay in the list:** an event with neither a linked venue nor an own place is listed; it has no point on the map.

## What exists today
- **Event list:** filters by event category (`tet`, taxonomy `eventType`) through the API.
- **Map feed (monorepo `packages/api/src/routes/geojson.ts`):** sends locations and, after them, published events that have not ended (today or later, Berlin time) with their own place (`type: "event"`, id `evt-<id>`, title, slug, dates). Its filter (text, terms, "and") treats both kinds alike. The terms of an event are its place terms, the "Veranstaltungsort" term (implicit) and its accessibility terms; event categories are not a filter.
- **Search embed (`components/modules/locationsEmbed.tsx`):** knows Einrichtungsart (`toi`), Trägerart (`too`), Zielgruppe (`ta`), Barrierefreiheit (`tacc`), text and ids; no event category, no list of events.
- **Embed layout (`components/app/LayoutLight.tsx`):** draws the logo, which links to the full site in a new window. A click on an event pin opens the event page in a new window (`docs/rules/site.md`, map section).

## What is missing
1. **Category filter in the feed (monorepo contract change):** the points for a set of categories are
   - events with their own place in one of the categories: their own pin;
   - other events in one of the categories that have not ended: their linked locations (the venues).
   For an event with its own place, the linked location is the organiser, not the venue (`docs/rules/site.md`), so it must not become a point. The list and the map must use the same events (same "not ended" rule), so that every point belongs to a listed event.
2. **Event embed with listing mode:** the list of the categories' events beside or below the map, event details inside the embed, the logo in the content column, no header bar. Location embeds may get the same listing mode later.
3. **Creator:** choosing one or more event categories, and the embed's URL key (for example `tet`, as the event list uses).
4. Rule text in `docs/rules/site.md`, tests and shots.

## Why not shadow locations
A location record per event with an own place was weighed against the current design. It would give the location list, the hand-picked embed and tour stops for free, none of which this requirement needs. It would not help the category filter: venue and organiser still have to be told apart. It costs a synced copy on every event edit, delete, end and berlin.de import, copies in location search, admin, exports and counts unless each filters them out, slug and visibility questions, and the "Veranstaltungsort" term as stored data again. The current design carries the requirement.

## Open questions
1. **After the event (the owner asks the client):** the feed and the list hold events that have not ended only, so a one-night event vanishes from the embed the day after. Keep it until a set date?
2. **Styling of the event list:** rows as on the events page (`components/ui/ListedEvent.tsx`, used in `components/modules/events.tsx`), or cards like the highlighted events on the home page (`components/ui/CardEvent.tsx`, used in `pages/index.tsx` and on the location page)?

## Likely work
- Monorepo: the feed filter (both cases above), contract rule and tests.
- Website: event embed with listing mode, creator, rule text in `docs/rules/site.md`, tests and shots.

## Later: hand-picked events
The owner's first aim for events with an own place was that they can be embedded. The category embed above covers that by category. Picking single events by hand is a separate, later step.
- **Today:** the select embed (`/embed/search/ids=<location ids>`, made with `components/modules/locationEmbedCodeSelect.tsx`) takes location ids only, and `components/modules/locationsEmbed.tsx` asks for no events when a list of ids is given (rule: "An embed with a list of location ids shows no events"). Tour stops are locations; an event cannot be a stop.
- **Open questions:**
  1. Events only, or a mix of locations and events in one embed?
  2. URL: a second parameter next to `ids` (for example `eventIds=`), or prefixed ids (`loc-12,evt-34`, like the feed's ids)? The old `ids=` must keep working, since embeds are public on partner sites.
  3. Past events: disappear, stay with a note, or show their last date? (Same question as the category embed's.)
  4. Search in the creator: today it searches locations; it would also need events (the quick search answers events with `geopoint`, see the monorepo `docs/rules/contract.md`).
  5. Whether the picked events appear in the list beside the map (the listing mode above) or as pins only.
- **Likely work:** website select creator and `locationsEmbed.tsx`; API probably none if the feed can be filtered by event id, else a small filter on `/geojson` (a monorepo contract change).
