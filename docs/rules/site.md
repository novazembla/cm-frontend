# The site

## Pages and data

**Every page carries the settings**
Every page loads `frontendSettings` in its data function and passes it as a page prop. The app shell needs it to mount.

**Static pages with revalidation**
Pages are built statically and revalidated in the background (`revalidate`); detail and filter pages use `fallback`. A build reads from the API configured in the environment.

**Copyrighted visuals carry a © credit**
Every visual that shows a credit (a photo, an illustration, a graphic, a scan or any other image or media item) shows it as "© <credit>": the sign, a space, the credit as the API delivers it. The line is the same in both languages, with no "Foto:"/"Photo:" label and no colon. The API delivers the credit without a prefix; the site adds the sign (text `text.photo.credits`). A visual without a credit shows no credit line. The credit appears with the picture, for hero and single images as for gallery images: while the picture is not drawn (the image is still processing, or failed), no credit line is drawn; a processing image shows its credit once its status poll answers READY.

**No image until it is ready**
On the website an image does not exist until it has been processed successfully. A hero image that is not ready (failed, uploaded, processing or waiting for a retry) draws no frame, no picture and no credit: the page shows the layout it has without a hero image (on the pages that draw a coloured block in place of a missing hero, that block), and the status poll keeps running behind it. When the poll answers READY, the hero area with the picture and its credit takes its place; a failed image is never asked for and never appears. A gallery image that is not ready has no box, as above.

**Plain text from HTML keeps its word breaks**
Where the site shows rich text as plain text (cards, teasers), each paragraph end, line break, list item, heading and table cell becomes one space, runs of whitespace become one space, and entities are decoded. The server and the browser produce the same text, so the hydrated page shows what the server rendered. A long text is cut at the limit, after the word the limit falls in, whatever line breaks it holds. Meta descriptions keep their line breaks: a paragraph end is a blank line, a line break a new line.

**Links from editorial data are links only for safe schemes**
On the venue page and the event page, the website and social-media addresses get a link only for http, https, mailto and tel; any other value is shown as text. A venue's address and contact details are always shown as text, never inserted as HTML.

**Values from the API are drawn safely**
Every value from the API is drawn as text unless the place that draws it shows rich text. Rich text is cleaned before it is drawn, on the server and in the browser: no script, no event-handler attributes, no embedded frames or objects, links only to the site's own pages and for http, https, mailto and tel (any other link loses its address); paragraphs, line breaks, bold, italics, lists, block quotes, headings h2 to h6 and safe links stay. An `embed` or `frame` without a closing tag is removed alone and the text after it stays; with a closing tag, it is removed with what lies between the tags. A website or social-media address of a venue or event, which the page draws as a link and not as rich text, is a link only when it is http, https, mailto or tel, otherwise it is shown as text.

**A venue links Bluesky, not Twitter**
The venue page lists the venue's website, Facebook, Instagram, Bluesky and YouTube links. A Twitter link stored for older venues is not shown, and the venue suggestion form asks for a Bluesky link (any URL) instead of a Twitter one.

**An event without accessibility terms shows its venues' ones**
The event page shows the event's own accessibility terms. An event without any shows the accessibility terms of its venues, each term once (terms only, not the venue's accessibility text). The filters of the event list, the map and the embedded map look at the event's own terms only. An event with its own place inherits none: its linked location is the organising institution, not where the event happens, so the page shows only the event's own terms.

**An event shows its place, its own or its venue's**
The "Veranstaltungsort" block of the event page shows the full address (street with house number, and post code with city, one line each) when street, house number, post code or city is filled in, else the free-text address, else nothing. An event with an own place also shows its directions under the address, under the label "Anfahrt / Wegbeschreibung" / "Directions". The directions are HTML (the editors write bold, italics, line breaks and links; a visitor's suggestion arrives as escaped paragraphs with line breaks) and are cleaned before they are drawn, on the server and in the browser: only paragraphs, line breaks, bold, italics and links (http, https or mailto, opened in a new tab with `rel="noopener noreferrer nofollow"`) stay; every other tag is removed and its text kept, script, style, frames and the like are removed with their content, and all other attributes are dropped. Old directions without any tag are shown as plain text with their line breaks kept. HTML that shows no text (an empty paragraph, a lone line break) shows no directions block. The map then shows the event's own point and moves to it, not to the venue; the pin has the colour of the event's own pin on the map when the map has it (the page looks again when the map's data arrives, and does not move the map a second time), else the venue's colour, else the default colour. A venue linked to an event with an own place is the organising institution: its section reads "Veranstaltende Einrichtung" / "Organising institution". An event without an own place reads as before.

**An event shows its gallery**
The event page shows its gallery as the location page does: below the further dates and before the share icons, and no gallery block when the event has no gallery images. In every gallery (location, event and tour stop pages), an image that is not ready (failed processing, or still on its way) takes no space and shows no credit line, and a gallery whose images are all not ready is not drawn at all. An image still on its way is asked for until it is ready and then appears with its credit; a failed image is never asked for and never appears.

**A venue's events at another place say so**
On the venue page, the card of an event with an own place carries the note "An einem anderen Ort" / "At another place". The same card elsewhere (the home page) is unchanged.

**"Upcoming weekend" on a weekend is the running weekend**
In the event list, the date range "weekend" ends on Monday 00:00. From Monday to Friday it is the coming Saturday and Sunday; on a Saturday or a Sunday it is the weekend that is running, from today 00:00, not the next one.

**Event lists show the full address**
Each entry of the event list shows the full address (as on the event page) when street, house number, post code or city is filled in, else the free-text address, else the text "Wird zu einem späteren Zeitpunkt bekannt gegeben" / "TBD".

**Every page names its canonical address**
The home page carries a canonical link like the detail pages: the site's address from `NEXT_PUBLIC_URL` (`config.baseUrl`) with `/` in German and `/en` in English, written in the same form as the other pages' canonical links.

**Shared and embedded addresses are absolute**
The addresses a visitor takes away are full addresses with scheme and host. These are the "copy link" address, the Facebook, Bluesky, WhatsApp and Messenger links of the share icons, the iframe address of the embed codes, and the links in the calendar file. They are built on `NEXT_PUBLIC_URL`. When that is empty, they are built on the address the browser shows, and the share icons and embed codes fill it in once the page is loaded. An address that already is absolute is passed on exactly as written. The canonical links and the social media image are written on the server and need `NEXT_PUBLIC_URL`.

**Lists keep their place on the way back**
When the visitor leaves the event list or the map's location list and comes back to it with the browser's back or forward button, the list shows as many items as before, also when the page the visitor opened was reloaded in between. The item the visitor last clicked stands where it stood on the screen; without a clicked item, the page stands at its old scroll position. The window is set again while late pictures move the page, until the visitor moves the window (scrolling, the scrollbar, a wheel or touch), presses a key or a pointer button, or 6 seconds have passed. The list keeps this per history entry in the browser's session storage: the number of loaded items, the clicked item and its distance from the top of the window, and the scroll position. It loads the items again with the same queries, in requests of at most 300 items made of whole pages, and draws them together after the last request has answered; until then it shows its loading state. If a request fails, the list starts with its first page, and shows the usual error when that fails too. The map of a filtered list is filtered again as before. The search of the embed code keeps no place.

**A new visit starts at the first page**
A link or menu entry to a list, a reload and a changed filter start the list at its first page, even when the browser still holds a longer list from before. Only back and forward restore a list.

**Lists load more when they are scrolled**
The event list and the map's location list load their next page by themselves when the end of the list (not the end of the page: the footer under the list stays reachable) comes within about two cards of the window, one request at a time, until the list holds 500 items. From then on, the "load more" button loads further pages. A load by itself that fails, or that adds no items although the list is not complete, stops the loading by itself: the button is then shown on screen, and the list asks again only when the visitor scrolls the end of the list out of the zone and back in, presses the button, or the list changes (more items, another total, another filter).

## The map

**Events with an own place are pins on the map**
The API's map feed holds the events that have an own place next to the locations. An event pin has the colour the API sends for it. Pointing at it (or tapping it on a touch screen) shows a popup with the title, the date or the date range in Berlin time, and the link "Veranstaltung ansehen" / "View event". A click opens the event page (`/veranstaltung/<slug>`, `/en/event/<slug>`) and moves the map to the pin's point. In the embed the page opens in a new window and the map does not move. An event at the point of a venue is in the same cluster as the venue; its leg opens the event.

**The map filter lists the event place term**
The map's filter panel lists a term only when a location carries it, except the event place term (`frontendSettings.eventPlaceTermId`, "Veranstaltungsort" / "Event location"). No location carries it: it stands for the events with an own place, so the panel lists it, even without locations, only while the map's data holds at least one event with an own place (an event feature). While the map data has not answered, or cannot be loaded, or holds no event, the term is not listed. The search embed creator uses the same panel. A link that already selects the term keeps filtering by it. No other place lists the term: not the location suggestion form, not a location page's terms.

**The filters match event pins as they match locations**
On a filtered map, the locations are the ones of the list. The event pins match the same filter: the text and the terms together (any term, or every term with "and"), the text only when it is longer than two characters, and without a chosen type of institution the events of reduced-visibility terms are hidden. An embed with a list of location ids shows no events. If the feed cannot be asked, the locations are drawn without events.

**The map stops at zoom 18**
Zoom 18 is the deepest zoom of the map, and the groups of places end there. The map does not zoom back after a move. With the grouping radius of 35 pixels, places up to about 6 metres apart share a group at zoom 18.

**A click on a group**
Below zoom 18 a click on a group that splits further zooms in to the level where it splits. A group that never splits (its places are within about 6 metres) opens its spiderfy at once, at the current zoom; the map only centres it. At zoom 18 a click on an open group does nothing; a click on a closed group opens it.

**At zoom 18 every group is open**
Once the map rests at zoom 18, every group on the screen opens its spiderfy by itself, and again after a pan for the groups that come into view. Several spiderfies are open at once. A filter, a change of the data or of the map view closes them and opens the groups of the new data. A group on the screen is open or closed, never half: the bubble of an open group is dark grey (#333) and every other bubble is burgundy; the number stays white.

**Closing on zoom**
The spiderfies that opened at zoom 18 close as soon as the zoom is below 18, by any amount. A spiderfy that a click opened below zoom 18 closes on the next change of the zoom. This holds for moves by the visitor and by the page alike.

**A click on a spider leg**
A click on a leg (on a touch screen: the link of the leg's popup) closes its group and opens the place's page. The map makes no move to the group's point; the page puts its highlight on the place's own point (a location's point; an event's own place, else its venue) and centres the map there. The group stays closed, and burgundy, until the visitor moves the map (a move by the page does not count) or clicks the group, which opens it again. The click on an event pin or a highlight keeps its own move to the pin's point. In the embed the page opens in a new window; the group closes and stays closed in the same way.

**The same on every map with groups**
The rules for groups hold on `/karte`, `/en/map` and the embeds that show groups. The embed with `cluster=0` shows no groups. The tour maps have their own pins and only share the limit of zoom 18.

**The view after a filter**
The first view of the map is the configured centre at zoom 13, placed in the part of the screen the drawer leaves free; it is not a fit to the places. After a filter, and in an embed with a filter or chosen places, the map fits the places (an embed without a filter shows the first view): every place is on the screen, clear of the drawer, the controls and the edges. The fit comes no closer than zoom 14 and no further out than the map's own limit (zoom 10), and it leaves no padding on the map, so the map cannot be dragged past its limits. A filter with no place leaves the view as it is. A reset of the filter brings back every place and leaves the view as it is. An embed has no drawer: its fit keeps only a margin to the frame.

**Homepage highlights on the map**
The map draws every highlight shown on the homepage that has a point, all at once. A location counts by its own point, an event by its own place first (only when its flag for an own place is on, and 0 is not a point), else by its venue, a tour by its first stop. The pin of an event at its own place has the colour of its own pin on the map, as on the event page: until the map's data is there, or when the data has no such pin, the venue's colour, and the default colour without a venue; when the data arrives the colour is taken without moving the map. A highlight without a point (its coordinates are missing: a location without coordinates, an event without an own place and without a venue, a tour whose first stop has none) is not drawn and does not move the map: when the visitor scrolls to its card, the map does not move. A card with a point moves the map to its place when the visitor scrolls to it and it is not the card that moved the map last, also when it is the first card; the page opens on the first view, not on the first card. When the map is centred again (the mission statement is opened or closed below 720 px, the 720 px line is crossed), it stays at the place a card last moved it to, and goes to the first view only if no card has moved it yet. Switching the language opens the page again on the first view. On the list from 720 px, a scroll position outside every card (above the first, below the last, the footer) leaves the map as it is. A pan or move of the map to a missing point is ignored, so the map never goes to the corner of its bounds.

**The first view of a tour map**
A tour map shows its stops and path only, not the places. The embedded tour fits its stops. The tour page fits its stops and then centres on the first stop, and a stop page centres on its stop, each in the part of the screen the drawer or the list of stops leaves free. The introduction leaves the view as it is.

**The position button stays on while the watch runs**
The position button shows "on" for as long as the browser's position watch runs. A failed position (unavailable, timed out) does not end it: the dot goes, the button stays on, and the next position draws the dot again without moving the map. After five failed positions in a row (a good position starts the count again) the watch ends and the button shows "off". A refused permission ends the watch at once, because no position can follow. A position outside the map area ends it as before.

## Languages

**Two languages, German first**
The site supports German and English only. German is the default and has no URL prefix; English pages are under `/en`. Every text key exists in both `public/locales/de/common.json` and `public/locales/en/common.json` (`npm run i18n:status`).

**A missing text falls back to a language that has it**
A text that is empty in the page language shows the default language's text; when that is empty too, the first other language that has one. Only when no language has a text does the site show nothing (or its "translation not found" note). Where a missing-translation note is requested, it comes before the fallback text.

**Dates are written in the page language**
A date shown as text follows the page language: German pages use the German form (28.3.2030), English pages the form DD/MM/YYYY (28/03/2030), never the American order.

**Event times are Berlin time**
Every date and time of an event is shown in Berlin time (Europe/Berlin), whatever the time zone of the visitor's browser: on the event page, in the event lists and cards, in the map popup and in the calendar file (which writes UTC and decides the calendar day in Berlin).

**The calendar file's notes**
The notes of the calendar file hold the event's description as plain text with its line breaks (unlike cards and teasers, which turn line breaks into spaces and cut after the word the limit falls in). A text over 300 characters is cut at the last space (line breaks do not count) within its first 300 characters (at character 300 when there is none) and ends with "…". Only when the description shows no text, the meta description takes its place. Then follow the event page's address and one line per venue with its page address.

**The language switch leads to the same page**
On a detail page (location, event, content page, tour, tour stop, tour introduction) the switch leads to the same page in the other language, with that language's slug, or with the slug the page's own links use when that one is empty. Elsewhere it leads to the other route name, where the page has one. The query string and the hash are kept.

**The home page follows the visitor's language choice**
When the site is opened on its home page and the visitor has picked a language with the switch before (see "The language choice is kept in the browser"), the home page changes to that language right after loading. The server first decides the language of `/` by the browser's language (Next.js locale detection), so the change happens in the browser: the German home page always follows the choice; the English home page only when the server redirected the visitor there, so a link or address that names `/en` directly stays English. Only the home page follows the choice: every other page keeps the language of its address, and navigating inside the site never changes the language by itself.

**Route twins**
A page with a German and an English route name has one route file per name, and both render the same module. A navigation entry without a path for a language is hidden in that language.

## Browsers

**The browser floor is WebGL2 and ES2022**
The site supports browsers with WebGL2 and ES2022, roughly browsers from 2022 and 2023 on. The map needs WebGL2.

**Without WebGL2 the page works without the map**
In a browser without WebGL2 the map is not drawn and a short notice (German and English) stands in the map area. The page does not break: header, lists, detail pages and the embed keep working.

## Design

**A library or component change keeps the look**
A change of a UI library or a swap of a component keeps the look; screenshots are the proof and are compared exactly, so every difference is shown. The owner may approve a difference that moves or resizes an element by up to about 3 px while colours, fonts, texts and icons stay the same and nothing wraps, overlaps or is cut off. Any other difference (another colour, font, size step or text, a changed line break, hidden or overlapping content, a change in roles, names or keyboard focus) is a defect of the change. An approved difference becomes the new baseline and is named in the round's handover.

## Accessibility and privacy

**The map is not the only way in**
The map canvas is hidden from screen readers (`aria-hidden`). Every map point is reachable by keyboard and screen reader through the lists.

**Tracking needs consent**
The analytics script (umami) is loaded only after the visitor has allowed tracking. The choice is kept only in the browser, in local storage under `cm-allow-tracking`, for a year; the server never sees it. After a year, or when the entry cannot be read, the banner asks again. A choice still stored in the former cookie `cm-allow-tracking` is moved to local storage once (for a year from the move) and the cookie is removed.

**The language choice is kept in the browser**
The language the visitor picks with the language switch is kept in local storage under `cm-language`, with no expiry and without asking for consent: it only remembers a choice the visitor made. Nothing else stores it, and no cookie is set for it.

The consent banner asks but blocks nothing: it is a named region early in the page, not a modal dialog. It does not keep the focus or lock the scrolling of the page, and Escape hides it without storing a choice.

**The focus ring keeps the site's colours**
Every control shows the site's focus ring when it has the keyboard focus: the half-transparent accent red of the colour scheme (theme shadow `outline`). It stays as it is on white and on the pink page background, even where its contrast is below the 3:1 of WCAG 1.4.11; the colour scheme decides it, and changing it is an owner decision for the whole site. A control may not hide the ring or replace it with a weaker one.

**The calendar follows the ARIA grid pattern**
The calendar of the date filter and the one of the suggestion form are a grid of days: one stop in the Tab order, the arrow keys, Home, End, Page Up and Page Down move between days, and the days before today are marked as disabled.

**Controls that do not navigate are buttons**
"Copy link" in the share icons copies the page address and goes nowhere, so it is a button, not a link; it looks like the share links next to it.

**Embedded frames have a name**
The preview of an embed creator is a frame with a title: "Vorschau der eingebetteten Karte" / "Preview of the embedded map" for the map embeds, "Vorschau der eingebetteten Tourenkarte" / "Preview of the embedded tour map" for the tour embed.

**"Load more" stays for keyboards and screen readers**
While a list loads by itself on scrolling, its "load more" button is hidden on screen but stays in the accessibility tree and in the Tab order; it shows when it has the keyboard focus, and it stays in place while its page loads. Without scroll detection in the browser, and once the list holds 500 items, the button is shown. After every page added, a status message reads "<n> von <total> angezeigt" / "<n> of <total> shown".

## Suggestion forms

**The event form asks for a full address**
The event suggestion form asks for the street, the house number, the post code and the city, with the labels, placeholders and rules of the venue form: street, house number and post code are required, the city is pre-filled with Berlin and required, and the post code is digits only (blanks are dropped) and sent as text, so a leading zero stays. They go to the API as `fullAddress` with an empty `co`; the free-text address field is gone. An optional "Anfahrt / Wegbeschreibung" field (directions) follows the address, takes at most 2000 characters and has the counter of the description fields; it is sent as text, `""` when empty.

**Admission costs are required**
The event suggestion form requires the admission costs as free text (so ranges fit) unless the event is marked free, although the API accepts events without them.

**An email address only has to look like one**
The email fields of the suggestion forms use the same check as the admin app: yup's `string().email()`. It refuses what is plainly not an address (no `@`, nothing before or after it, a space, a letter outside ASCII such as `ä`, an `_` in the domain) and accepts the rest, including a domain without a dot (`ada@localhost`) and dots in unusual places (`.ada@`, `ada.@`, `a..b@`). The address is sent as typed. The API stores it unchecked.

**Slugs transliterate German letters**
Slugs built from suggestions replace `ä ö ü ß` with `ae oe ue ss` and strip other accents (`utils/slugify.ts`).

**Description limits and counter**
The description fields of both suggestion forms and the event form's directions field take at most 2000 characters and show a counter inside the field at its bottom right ("N/2000 Zeichen"): plain text, gray within the limit, the error text's red above it, no background; it stays visible while the field has the focus, and the last line of text never runs under it. Typing past the limit is allowed; the form refuses it on submit. The event's organiser field stops at 500 characters, without a counter. The comment fields have no limit.

**The image is connected with its claim key**
The image of a suggestion is connected with the id and the claim key that the upload answered; a new upload replaces both. The form field `heroImage` stays the numeric id.

**The preview asks for its status with the claim key**
The status poll of the image preview in the suggestion forms carries the claim key of that upload (`imageStatus(id, claimKey)`), because the API answers a visitor about an unused suggestion image only with its key. Without a key, as for every image of a published record, the poll sends the id alone. When the suggestion is submitted, the form is replaced by the thank-you message and the preview with its poll is gone; the claimed image is no longer a suggestion image, so no request for it is made afterwards and no error is shown.

**No submit while an image uploads**
While an image upload runs, the submit button of both suggestion forms is disabled, with no tooltip and no message, and Enter in a field does not submit either; the form is checked only once the upload has ended (succeeded or failed). The image is never lost to a submit.
