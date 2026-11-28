# Backlog: embed hand-picked events that have their own place

Status: backlog, not planned. The owner asked for it in the partner round `event-place` (2026-11-28). One aim of events with their own place is that they can be embedded.

## What works today
- An event with its own place is not a location. Nothing is stored as a "shadow location": the event carries its own switch, point, full address, directions and place terms. The API's map feed (`/geojson`) sends it as a feature of type `event` (id `evt-<id>`), after the locations.
- **Map and search embed (`/embed/search/...`, made with the search creator `components/modules/locationEmbedCodeSearch.tsx`):** event pins follow the same filter as the locations (`docs/rules/site.md`, map section). Each event counts as having the "Veranstaltungsort" term, so an embed filtered by that term shows exactly the events with their own place, and term mixes work as for locations. A click opens the event page in a new window.
- **Lists:** the location list next to the map, in the site and in the embed, holds locations only. Events with their own place appear as pins, and in the event list and on the event page like any event.

## What is missing
- **Select embed (`/embed/search/ids=<location ids>`, made with `components/modules/locationEmbedCodeSelect.tsx`):** it takes location ids only. `components/modules/locationsEmbed.tsx` asks for no events when a list of ids is given ("hand-picked locations: no events"; rule: "An embed with a list of location ids shows no events"). So a single event, or a hand-picked set of events, cannot be embedded.
- **Tour embed:** tour stops are locations. An event cannot be a stop.

## Open questions for the owner
1. **What is picked:** events only, or a mix of locations and events in one embed?
2. **URL:** a second parameter next to `ids` (for example `eventIds=`), or prefixed ids (`loc-12,evt-34`, like the feed's ids). The URL is public once an embed is on a partner site, so the old `ids=` must keep working.
3. **Past events:** an embedded event that has ended may disappear, stay with a note, or show its last date.
4. **Search in the creator:** today it searches locations. It would also need events with an own place (quick search answers events with `geopoint`; see the monorepo `docs/rules/contract.md`).
5. **List in the embed:** whether the picked events also appear in the list beside the map, or as pins only as today.

## Likely work
- Website: select creator (search, chosen list, code), `locationsEmbed.tsx` (load the picked events from the feed or by id), rule text in `docs/rules/site.md`, tests and shots for the creator and the embed.
- API: probably none if the feed can be filtered by event id. Otherwise a small filter on `/geojson` (a monorepo contract change).
