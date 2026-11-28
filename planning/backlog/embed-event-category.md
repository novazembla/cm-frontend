# Backlog: map embed for one event category (e.g. "Lange Nacht der Bilder")

Status: backlog, not planned. The owner brought the requirement in the partner round `event-place` (2026-11-28). Related: `embed-own-place-events.md` (hand-picked events).

## The requirement
- An embed code for one event category, for example "Lange Nacht der Bilder", so event categories become a filter of the map.
- The map is embedded on the event's own website and shows only the map points of that category. Today a visitor can leave the embed for the full map with all points.
- Wishes: the list of the category's events without a filter panel; the map points are the places where the category's events happen; no logo, no header.
- Later ideas: an embed code creator for events, and a list view for location and event embeds.

## What exists today
- **Event list:** filters by event category (`tet`, taxonomy `eventType`) through the API.
- **Map feed (monorepo `packages/api/src/routes/geojson.ts`):** sends locations and, after them, published events that have not ended (today or later, Berlin time) with their own place (`type: "event"`, id `evt-<id>`, title, slug, dates). Its filter (text, terms, "and") treats both kinds alike. The terms of an event are its place terms, the "Veranstaltungsort" term (implicit) and its accessibility terms; event categories are not a filter.
- **Search embed (`components/modules/locationsEmbed.tsx`):** knows Einrichtungsart (`toi`), Trägerart (`too`), Zielgruppe (`ta`), Barrierefreiheit (`tacc`), text and ids; no event category.
- **Leaving the map:** the embed layout (`components/app/LayoutLight.tsx`) draws the logo, which links to the full site in a new window.

## What is missing
1. **Category filter in the feed (monorepo contract change):** the points of a category are
   - events with their own place and that category: their own pin;
   - other current events of that category: their linked locations (the venues).
   For an event with its own place, the linked location is the organiser, not the venue (`docs/rules/site.md`), so it must not become a point of the category.
2. **Category in the embed:** a URL key (for example `tet`, as the event list uses), the search creator, rule text and tests.
3. **No logo, no header:** an embed option that hides the logo, so the embed has no way out to the full map.
4. **Event list in the embed:** the category's events beside or below the map, without a filter panel.

## Why not shadow locations
A location record per event with an own place was weighed against the current design. It would give the location list, the hand-picked embed and tour stops for free, none of which this requirement needs. It would not help the category filter: venue and organiser still have to be told apart. It costs a synced copy on every event edit, delete, end and berlin.de import, copies in location search, admin, exports and counts unless each filters them out, slug and visibility questions, and the "Veranstaltungsort" term as stored data again. The current design carries the requirement.

## Open questions for the owner
1. **"Veranstaltungsliste ohne Filter":** the category's events listed without a filter panel, or all events?
2. **After the event:** the feed holds events that have not ended only, so the pins of a one-night event vanish once it is over. Keep them until a set date?
3. **Venues:** a venue shows while it has a published event of the category that has not ended (events still to come count). Should a venue also show without one, for example for a fixed list of participants?
4. **Logo:** hide it only, or also any other link to the full site (event pages open in a new window today)?
5. **Several categories:** one category per embed, or a mix?

## Likely work
- Monorepo: the feed filter (both cases above), contract rule and tests.
- Website: embed URL key, creator, logo option, event list in the embed, rule text in `docs/rules/site.md`, tests and shots.
