# Review content on the local dev install

The pages worth looking at when reviewing the website by hand: the main pages, every feature record of the dev seed (the records whose title names what they show, e.g. `Event: own place, host 1`) and the site's info pages. The links point to the local website at http://localhost:3000. It must run against the monorepo's dev API, seeded with `npm run package:api:db:seed:dev:init` in the monorepo. The seed's slugs are the same on every run; its dates are relative to the day of the seed run, so re-seed if the events have moved into the past. Records in only one language have only that link. Unpublished records (draft, for review, trashed, …) are not public and not listed.

What each record shows is in the monorepo's `packages/api/src/db/seed/dev/DESIGN.md` (feature catalogue). For the event place work look at the map, the event suggestion form, the `Event: own place …` events, `Event: accessibility from venue`, `Location: hosts own-place events`, Kulturhaus Karlshorst and `Location: complete`.

| type | name | link |
|---|---|---|
| home | Home page (DE) | http://localhost:3000/ |
| home | Home page (EN) | http://localhost:3000/en |
| map | Map (DE) | http://localhost:3000/karte |
| map | Map (EN) | http://localhost:3000/en/map |
| event list | Event list (DE) | http://localhost:3000/veranstaltungen |
| event list | Event list (EN) | http://localhost:3000/en/events |
| tour list | Tour list (DE) | http://localhost:3000/touren |
| tour list | Tour list (EN) | http://localhost:3000/en/tours |
| suggestion form | Location suggestion (DE) | http://localhost:3000/ort-vorschlagen |
| suggestion form | Location suggestion (EN) | http://localhost:3000/en/suggest-a-location |
| suggestion form | Event suggestion: full address and directions (DE) | http://localhost:3000/veranstaltung-vorschlagen |
| suggestion form | Event suggestion: full address and directions (EN) | http://localhost:3000/en/veranstaltung-vorschlagen |
| event | Event: 1 date (DE) | http://localhost:3000/veranstaltung/event-1-date-de |
| event | Event: 1 date (EN) | http://localhost:3000/en/event/event-1-date-en |
| event | Event: 12 dates (DE) | http://localhost:3000/veranstaltung/event-12-dates-de |
| event | Event: 12 dates (EN) | http://localhost:3000/en/event/event-12-dates-en |
| event | Event: 3 locations (DE) | http://localhost:3000/veranstaltung/event-3-locations-de |
| event | Event: 3 locations (EN) | http://localhost:3000/en/event/event-3-locations-en |
| event | Event: accessibility from venue (DE) | http://localhost:3000/veranstaltung/event-accessibility-from-venue-de |
| event | Event: accessibility from venue (EN) | http://localhost:3000/en/event/event-accessibility-from-venue-en |
| event | Event: complete (DE) | http://localhost:3000/veranstaltung/event-complete-de |
| event | Event: complete (EN) | http://localhost:3000/en/event/event-complete-en |
| event | Event: DE only (DE) | http://localhost:3000/veranstaltung/event-de-only-de |
| event | Event: EN only (EN) | http://localhost:3000/en/event/event-en-only-en |
| event | Event: ends at midnight (DE) | http://localhost:3000/veranstaltung/event-ends-at-midnight-de |
| event | Event: ends at midnight (EN) | http://localhost:3000/en/event/event-ends-at-midnight-en |
| event | Event: expired homepage highlight (DE) | http://localhost:3000/veranstaltung/event-expired-homepage-highlight-de |
| event | Event: expired homepage highlight (EN) | http://localhost:3000/en/event/event-expired-homepage-highlight-en |
| event | Event: free (DE) | http://localhost:3000/veranstaltung/event-free-de |
| event | Event: free (EN) | http://localhost:3000/en/event/event-free-en |
| event | Event: homepage highlight (DE) | http://localhost:3000/veranstaltung/event-homepage-highlight-de |
| event | Event: homepage highlight (EN) | http://localhost:3000/en/event/event-homepage-highlight-en |
| event | Event: HTML description (DE) | http://localhost:3000/veranstaltung/event-html-description-de |
| event | Event: HTML description (EN) | http://localhost:3000/en/event/event-html-description-en |
| event | Event: imported from berlin.de (DE) | http://localhost:3000/veranstaltung/event-imported-from-berlinde-de |
| event | Event: imported from berlin.de (EN) | http://localhost:3000/en/event/event-imported-from-berlinde-en |
| event | Event: long title – … (long title) (DE) | http://localhost:3000/veranstaltung/event-long-title-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-de |
| event | Event: long title – … (long title) (EN) | http://localhost:3000/en/event/event-long-title-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-en |
| event | Event: multi-day (DE) | http://localhost:3000/veranstaltung/event-multi-day-de |
| event | Event: multi-day (EN) | http://localhost:3000/en/event/event-multi-day-en |
| event | Event: next year (DE) | http://localhost:3000/veranstaltung/event-next-year-de |
| event | Event: next year (EN) | http://localhost:3000/en/event/event-next-year-en |
| event | Event: no location (address only) (DE) | http://localhost:3000/veranstaltung/event-no-location-address-only-de |
| event | Event: no location (address only) (EN) | http://localhost:3000/en/event/event-no-location-address-only-en |
| event | Event: organiser (DE) | http://localhost:3000/veranstaltung/event-organiser-de |
| event | Event: organiser (EN) | http://localhost:3000/en/event/event-organiser-en |
| event | Event: own place and venue (DE) | http://localhost:3000/veranstaltung/event-own-place-and-venue-de |
| event | Event: own place and venue (EN) | http://localhost:3000/en/event/event-own-place-and-venue-en |
| event | Event: own place, host 1 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-1-de |
| event | Event: own place, host 1 (EN) | http://localhost:3000/en/event/event-own-place-host-1-en |
| event | Event: own place, host 2 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-2-de |
| event | Event: own place, host 2 (EN) | http://localhost:3000/en/event/event-own-place-host-2-en |
| event | Event: own place, host 3 (DE) | http://localhost:3000/veranstaltung/event-own-place-host-3-de |
| event | Event: own place, host 3 (EN) | http://localhost:3000/en/event/event-own-place-host-3-en |
| event | Event: own place, no venue (DE) | http://localhost:3000/veranstaltung/event-own-place-no-venue-de |
| event | Event: own place, no venue (EN) | http://localhost:3000/en/event/event-own-place-no-venue-en |
| event | Event: past (DE) | http://localhost:3000/veranstaltung/event-past-de |
| event | Event: past (EN) | http://localhost:3000/en/event/event-past-en |
| event | Event: past and upcoming (DE) | http://localhost:3000/veranstaltung/event-past-and-upcoming-de |
| event | Event: past and upcoming (EN) | http://localhost:3000/en/event/event-past-and-upcoming-en |
| event | Event: price range text (DE) | http://localhost:3000/veranstaltung/event-price-range-text-de |
| event | Event: price range text (EN) | http://localhost:3000/en/event/event-price-range-text-en |
| event | Event: this weekend (DE) | http://localhost:3000/veranstaltung/event-this-weekend-de |
| event | Event: this weekend (EN) | http://localhost:3000/en/event/event-this-weekend-en |
| event | Event: ticket fee (DE) | http://localhost:3000/veranstaltung/event-ticket-fee-de |
| event | Event: ticket fee (EN) | http://localhost:3000/en/event/event-ticket-fee-en |
| event | Event: today (DE) | http://localhost:3000/veranstaltung/event-today-de |
| event | Event: today (EN) | http://localhost:3000/en/event/event-today-en |
| location | Kulturhaus Karlshorst (DE), regular venue of "Event: own place and venue" | http://localhost:3000/ort/kulturhaus-karlshorst |
| location | Kulturhaus Karlshorst (EN), regular venue of "Event: own place and venue" | http://localhost:3000/en/location/kulturhaus-karlshorst |
| location | Location: 3 institution types (DE) | http://localhost:3000/ort/location-3-institution-types-de |
| location | Location: 3 institution types (EN) | http://localhost:3000/en/location/location-3-institution-types-en |
| location | Location: complete (DE) | http://localhost:3000/ort/location-complete-de |
| location | Location: complete (EN) | http://localhost:3000/en/location/location-complete-en |
| location | Location: DE only (DE) | http://localhost:3000/ort/location-de-only-de |
| location | Location: edge of the area (DE) | http://localhost:3000/ort/location-edge-of-the-area-de |
| location | Location: edge of the area (EN) | http://localhost:3000/en/location/location-edge-of-the-area-en |
| location | Location: EN only (EN) | http://localhost:3000/en/location/location-en-only-en |
| location | Location: hosts own-place events (DE) | http://localhost:3000/ort/location-hosts-own-place-events-de |
| location | Location: hosts own-place events (EN) | http://localhost:3000/en/location/location-hosts-own-place-events-en |
| location | Location: HTML description (DE) | http://localhost:3000/ort/location-html-description-de |
| location | Location: HTML description (EN) | http://localhost:3000/en/location/location-html-description-en |
| location | Location: image processing failed (DE) | http://localhost:3000/ort/location-image-processing-failed-de |
| location | Location: image processing failed (EN) | http://localhost:3000/en/location/location-image-processing-failed-en |
| location | Location: long title – … (long title) (DE) | http://localhost:3000/ort/location-long-title-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-de |
| location | Location: long title – … (long title) (EN) | http://localhost:3000/en/location/location-long-title-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-en |
| location | Location: many events (DE) | http://localhost:3000/ort/location-many-events-de |
| location | Location: many events (EN) | http://localhost:3000/en/location/location-many-events-en |
| location | Location: many images (DE) | http://localhost:3000/ort/location-many-images-de |
| location | Location: many images (EN) | http://localhost:3000/en/location/location-many-images-en |
| location | Location: minimal (DE) | http://localhost:3000/ort/location-minimal-de |
| location | Location: minimal (EN) | http://localhost:3000/en/location/location-minimal-en |
| location | Location: next to another (DE) | http://localhost:3000/ort/location-next-to-another-de |
| location | Location: next to another (EN) | http://localhost:3000/en/location/location-next-to-another-en |
| location | Location: no coordinates (DE) | http://localhost:3000/ort/location-no-coordinates-de |
| location | Location: no coordinates (EN) | http://localhost:3000/en/location/location-no-coordinates-en |
| location | Location: no terms (DE) | http://localhost:3000/ort/location-no-terms-de |
| location | Location: no terms (EN) | http://localhost:3000/en/location/location-no-terms-en |
| location | Location: owned by contributor (DE) | http://localhost:3000/ort/location-owned-by-contributor-de |
| location | Location: owned by contributor (EN) | http://localhost:3000/en/location/location-owned-by-contributor-en |
| location | Location: published (DE) | http://localhost:3000/ort/location-published-de |
| location | Location: published (EN) | http://localhost:3000/en/location/location-published-en |
| location | Location: same address A (DE) | http://localhost:3000/ort/location-same-address-a-de |
| location | Location: same address A (EN) | http://localhost:3000/en/location/location-same-address-a-en |
| location | Location: same address B (DE) | http://localhost:3000/ort/location-same-address-b-de |
| location | Location: same address B (EN) | http://localhost:3000/en/location/location-same-address-b-en |
| location | Location: Umlaute äöü ÄÖÜ ß (DE) | http://localhost:3000/ort/location-umlaute-aeoeue-aeoeue-ss-de |
| location | Location: Umlaute äöü ÄÖÜ ß (EN) | http://localhost:3000/en/location/location-umlaute-aeoeue-aeoeue-ss-en |
| location | Location: used by tour stop (DE) | http://localhost:3000/ort/location-used-by-tour-stop-de |
| location | Location: used by tour stop (EN) | http://localhost:3000/en/location/location-used-by-tour-stop-en |
| location | Location: visible from next week (DE) | http://localhost:3000/ort/location-visible-from-next-week-de |
| location | Location: visible from next week (EN) | http://localhost:3000/en/location/location-visible-from-next-week-en |
| location | Location: visible until yesterday (DE) | http://localhost:3000/ort/location-visible-until-yesterday-de |
| location | Location: visible until yesterday (EN) | http://localhost:3000/en/location/location-visible-until-yesterday-en |
| tour | Tour: 12 stops (DE) | http://localhost:3000/tour/tour-12-stops-de |
| tour | Tour: 12 stops (EN) | http://localhost:3000/en/tour/tour-12-stops-en |
| tour | Tour: 3 stops (DE) | http://localhost:3000/tour/tour-3-stops-de |
| tour | Tour: 3 stops (EN) | http://localhost:3000/en/tour/tour-3-stops-en |
| tour | Tour: complete (DE) | http://localhost:3000/tour/tour-complete-de |
| tour | Tour: complete (EN) | http://localhost:3000/en/tour/tour-complete-en |
| tour | Tour: DE only (DE) | http://localhost:3000/tour/tour-de-only-de |
| tour | Tour: long path (DE) | http://localhost:3000/tour/tour-long-path-de |
| tour | Tour: long path (EN) | http://localhost:3000/en/tour/tour-long-path-en |
| tour | Tour: no stops (DE) | http://localhost:3000/tour/tour-no-stops-de |
| tour | Tour: no stops (EN) | http://localhost:3000/en/tour/tour-no-stops-en |
| tour | Tour: stops share a location (DE) | http://localhost:3000/tour/tour-stops-share-a-location-de |
| tour | Tour: stops share a location (EN) | http://localhost:3000/en/tour/tour-stops-share-a-location-en |
| tour stop | Tour: complete, stop 1 (DE) | http://localhost:3000/tour/tour-complete-de/1 |
| tour stop | Tour: complete, stop 2 (EN) | http://localhost:3000/en/tour/tour-complete-en/2 |
| page | Page: DE only (DE) | http://localhost:3000/seite/page-de-only-de |
| page | Page: HTML content (DE) | http://localhost:3000/seite/page-html-content-de |
| page | Page: HTML content (EN) | http://localhost:3000/en/page/page-html-content-en |
| page | Page: long – … (long title) (DE) | http://localhost:3000/seite/page-long-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-de |
| page | Page: long – … (long title) (EN) | http://localhost:3000/en/page/page-long-ein-sehr-langer-titel-der-zeigt-wie-listen-karten-formulare-und-detailseiten-mit-ueberlaenge-umgehen-ohne-dass-layout-oder-umbruch-kaputtgehen-auch-wenn-niemand-so-etwas-freiwillig-eingibt-en |
| page | Page: published (DE) | http://localhost:3000/seite/page-published-de |
| page | Page: published (EN) | http://localhost:3000/en/page/page-published-en |
| info page | Über die Kulturkarte | http://localhost:3000/seite/ueber-die-kulturkarte |
| info page | About the culture map | http://localhost:3000/en/page/about-the-culture-map |
| info page | Barrierefreiheit | http://localhost:3000/seite/barrierefreiheit |
| info page | Accessibility information | http://localhost:3000/en/page/accessibility-information |
| info page | Nutzungshinweise | http://localhost:3000/seite/nutzungshinweise |
| info page | Usage guidance | http://localhost:3000/en/page/usage-guidance |
| info page | Orte einbinden | http://localhost:3000/seite/orte-einbinden |
| info page | Embed locations | http://localhost:3000/en/page/embed-locations |
| info page | Inhalte vorschlagen | http://localhost:3000/seite/inhalte-vorschlagen |
| info page | Impressum | http://localhost:3000/seite/impressum |
| info page | Imprint | http://localhost:3000/en/page/imprint |
| info page | Datenschutzinformation | http://localhost:3000/seite/datenschutzinformation |
| info page | Privacy information | http://localhost:3000/en/page/privacy-information |
| embed creator | Search embed creator (DE) | http://localhost:3000/embed/create/search |
| embed creator | Select embed creator (DE) | http://localhost:3000/embed/create/select |
| embed creator | Tour embed creator (DE) | http://localhost:3000/embed/create/tour |
| embed creator | Tour embed creator (EN) | http://localhost:3000/en/embed/create/tour |
| embed | Embedded map (DE) | http://localhost:3000/embed/search |
| embed | Embedded tour: Tour: complete (DE) | http://localhost:3000/embed/tour/tour-complete-de |
| error | 404 page (DE) | http://localhost:3000/gibt-es-nicht |
| error | 404 page (EN) | http://localhost:3000/en/does-not-exist |
| error | 500 page | http://localhost:3000/500 |
