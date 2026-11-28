# Review content on the local dev install

Pages to look at when reviewing the event place work (own place, full address, directions, event pins, accessibility from the venue) by hand. The links point to the local website at http://localhost:3000. It must run against the monorepo's dev API, seeded with `npm run package:api:db:seed:dev:init` in the monorepo. The seed's slugs are the same on every run; its dates are relative to the day of the seed run, so re-seed if the events have moved into the past.

What each record shows is in the monorepo's `packages/api/src/db/seed/dev/DESIGN.md` (feature catalogue).

| type | name | link |
|---|---|---|
| map | Map with the event pins (DE) | http://localhost:3000/karte |
| map | Map with the event pins (EN) | http://localhost:3000/en/map |
| event list | Event list (DE) | http://localhost:3000/veranstaltungen |
| event list | Event list (EN) | http://localhost:3000/en/events |
| suggestion form | Event suggestion: full address and directions (DE) | http://localhost:3000/veranstaltung-vorschlagen |
| suggestion form | Event suggestion: full address and directions (EN) | http://localhost:3000/en/veranstaltung-vorschlagen |
| event | Event: own place, host 1 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-1-de |
| event | Event: own place, host 1 (EN) | http://localhost:3000/en/event/event-own-place-host-1-en |
| event | Event: own place, host 2 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-2-de |
| event | Event: own place, host 2 (EN) | http://localhost:3000/en/event/event-own-place-host-2-en |
| event | Event: own place, host 3 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-3-de |
| event | Event: own place, host 3 (EN) | http://localhost:3000/en/event/event-own-place-host-3-en |
| event | Event: own place, no venue (DE) | http://localhost:3000/veranstaltung/event-own-place-no-venue-de |
| event | Event: own place, no venue (EN) | http://localhost:3000/en/event/event-own-place-no-venue-en |
| event | Event: own place and venue (DE) | http://localhost:3000/veranstaltung/event-own-place-and-venue-de |
| event | Event: own place and venue (EN) | http://localhost:3000/en/event/event-own-place-and-venue-en |
| event | Event: accessibility from venue (DE) | http://localhost:3000/veranstaltung/event-accessibility-from-venue-de |
| event | Event: accessibility from venue (EN) | http://localhost:3000/en/event/event-accessibility-from-venue-en |
| location | Location: hosts own-place events (DE), venue of host 1–3 | http://localhost:3000/ort/location-hosts-own-place-events-de |
| location | Location: hosts own-place events (EN), venue of host 1–3 | http://localhost:3000/en/location/location-hosts-own-place-events-en |
| location | Kulturhaus Karlshorst (DE), venue of "own place and venue" | http://localhost:3000/ort/kulturhaus-karlshorst |
| location | Kulturhaus Karlshorst (EN), venue of "own place and venue" | http://localhost:3000/en/location/kulturhaus-karlshorst |
| location | Location: complete (DE), venue of "accessibility from venue" | http://localhost:3000/ort/location-complete-de |
| location | Location: complete (EN), venue of "accessibility from venue" | http://localhost:3000/en/location/location-complete-en |
