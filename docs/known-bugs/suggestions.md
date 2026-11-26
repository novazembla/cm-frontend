# Known bugs: suggestion forms

Rules: `docs/known-bugs/README.md`.

## Location form

### FE-601 The phone number of a location suggestion is never sent
- **Severity:** medium
- **Class:** FORM-UI
- **Module:** suggestions
- **What the code does:** the phone field is registered as `phone`, but the schema and the payload read `phone1` (`pick(newData, ["email1", "phone1"])`). The visitor's phone number is dropped silently; `contactInfo` carries no `phone1`.
- **What it should do:** send what the visitor typed as `contactInfo.phone1`.
- **Where:** `components/modules/suggest-location.tsx › ModuleComponentSuggestLocation`
- **Proven by:** `test/suggestions/location-form.test.tsx › location form submit payload [BUG] FE-601 sends the phone number the visitor typed`

### FE-602 The title field of the location form is not labelled
- **Severity:** medium
- **Class:** A11Y
- **Module:** suggestions
- **Pattern:** `title-id-clash`
- **What the code does:** the page heading (`PageTitle`) and the title input both have `id="title"`. The label's `for` resolves to the first element, the `h1`, so the input has no label: no accessible name, a click on the label does not focus it.
- **What it should do:** the input has its own unique id and is labelled "Name of location" / "Name des Ortes".
- **Where:** `components/ui/PageTitle.tsx › PageTitle`; `components/modules/suggest-location.tsx › ModuleComponentSuggestLocation`
- **Proven by:**
  - `test/suggestions/location-form.test.tsx › location form: title label [BUG] FE-602 labels the title input with its own label (de)`
  - `test/suggestions/location-form.test.tsx › location form: title label [BUG] FE-602 labels the title input with its own label (en)`
- **Also:** FE-603

### FE-603 The title field of the event form is not labelled
- **Severity:** medium
- **Class:** A11Y
- **Module:** suggestions
- **Pattern:** `title-id-clash`
- **What the code does:** the same clash as FE-602: the `h1` of `PageTitle` and the title input share `id="title"`, so the label "Event Title" / "Titel" does not reach the input.
- **What it should do:** the input is labelled by its own label.
- **Where:** `components/ui/PageTitle.tsx › PageTitle`; `components/modules/suggest-event.tsx › ModuleComponentSuggestEvent`
- **Proven by:**
  - `test/suggestions/event-form.test.tsx › event form: title label [BUG] FE-603 labels the title input with its own label (de)`
  - `test/suggestions/event-form.test.tsx › event form: title label [BUG] FE-603 labels the title input with its own label (en)`
- **Also:** FE-602

## Uploads

### FE-604 A location suggestion is sent while its image is still uploading
- **Severity:** medium
- **Class:** FORM-UI
- **Module:** suggestions
- **Pattern:** `submit-ignores-upload`
- **What the code does:** `activeUploadCounter` only feeds `FormNavigationBlock`. `onSubmit` never looks at it, so a submit during an upload sends the suggestion without `heroImage`; the success page then replaces the form and the upload result is lost. The visitor believes the image was sent.
- **What it should do:** while an upload runs, the submit is blocked (no mutation), as the upload counter is meant to do.
- **Where:** `components/modules/suggest-location.tsx › ModuleComponentSuggestLocation`
- **Proven by:** `test/suggestions/uploads.test.tsx › submit while an upload is running [BUG] FE-604 does not send the location suggestion while an image upload is running`
- **Also:** FE-605

### FE-605 An event suggestion is sent while its image is still uploading
- **Severity:** medium
- **Class:** FORM-UI
- **Module:** suggestions
- **Pattern:** `submit-ignores-upload`
- **What the code does:** the same as FE-604 in the event form.
- **What it should do:** block the submit while an upload runs.
- **Where:** `components/modules/suggest-event.tsx › ModuleComponentSuggestEvent`
- **Proven by:** `test/suggestions/uploads.test.tsx › submit while an upload is running [BUG] FE-605 does not send the event suggestion while an image upload is running`
- **Also:** FE-604

## Event form

### FE-606 The event type terms are dropped when the settings have no institution taxonomy
- **Severity:** low
- **Class:** DATA
- **Module:** suggestions
- **What the code does:** the terms are collected only `if (settings?.taxonomies?.typeOfInstitution?.terms)`, a condition copied from the location form. The event form uses `eventType` and `accessibility`; without `typeOfInstitution` in the settings, the chosen terms are not sent. The reset of `eventType` also checks the institution taxonomy, and `reset({ resetVars, ... })` nests the reset values under a key `resetVars`.
- **What it should do:** send the terms of `eventType` and `accessibility` whenever they exist.
- **Where:** `components/modules/suggest-event.tsx › ModuleComponentSuggestEvent`
- **Proven by:** `test/suggestions/event-form.test.tsx › event form submit payload [BUG] FE-606 sends the chosen event type when the settings carry no institution taxonomy`

## Event dates

### FE-607 A cloned date row shifts its times by one hour across the change to summer time
- **Severity:** medium
- **Class:** DATETIME
- **Module:** suggestions
- **What the code does:** "Clone current line" adds 24 hours in milliseconds. A row cloned from 30 March 2030 (10:00 to 18:00) to 31 March, the day Berlin changes to summer time, gets 11:00 to 19:00 local.
- **What it should do:** keep the wall-clock times: add one calendar day in Berlin time.
- **Where:** `components/modules/suggest-event-dates.tsx › SuggestEventDates`
- **Proven by:** `test/suggestions/event-form.test.tsx › event dates [BUG] FE-607 keeps the wall-clock times when a cloned row crosses the change to summer time`

### FE-608 The begin and end time inputs have the wrong labels
- **Severity:** medium
- **Class:** A11Y
- **Module:** suggestions
- **What the code does:** both time inputs get `id="dates{n}end"`, and the begin label points at `dates{n}begin`, which does not exist. The begin input is labelled "End" (the first element with that id), the end input has no label, and the ids repeat.
- **What it should do:** unique ids, begin labelled "Begin" and end labelled "End".
- **Where:** `components/modules/suggest-event-dates.tsx › SuggestEventDates`
- **Proven by:** `test/suggestions/event-form.test.tsx › event dates [BUG] FE-608 labels the begin time input as Begin and the end time input as End`

### FE-609 The date of an event row is shown in the German format on English pages
- **Severity:** low
- **Class:** I18N
- **Module:** suggestions
- **What the code does:** `DatePicker` formats the date with `toLocaleDateString("de")`, on the page and after a pick. An English visitor sees `28.3.2030`; the calendar popup next to it follows the page language.
- **What it should do:** format the date in the page language; English pages use the British format (DD/MM/YYYY), never the US order.
- **Where:** `components/forms/DatePicker.tsx › DatePicker`
- **Proven by:** `test/suggestions/event-form.test.tsx › event dates [BUG] FE-609 shows the date in the format of the page language`

### FE-1201 Picking another day in the calendar leaves the begin and end on the first day
- **Severity:** medium
- **Class:** DATETIME
- **Module:** suggestions
- **What the code does:** the calendar's pick sets only the row's `date`. `begin` and `end` keep the day the row started with, until the visitor edits a time. A visitor who picks 30 March for an event that starts on the 28th by default sends `date` 30 March and times on 28 March.
- **What it should do:** move `begin` and `end` to the picked day, with their times.
- **Where:** `components/modules/suggest-event-dates.tsx › SuggestEventDates`
- **Proven by:** `test/suggestions/event-dates-pick.test.tsx › event dates: the calendar [BUG] FE-1201 after another day is picked, the begin and end are on that day`

## Backend errors

### FE-1309 A GraphQL error on a suggestion form page gives a page without settings
- **Severity:** medium
- **Class:** DATA
- **Module:** suggestions
- **Pattern:** `settings-error-ignored`
- **What the code does:** when the API answers with a GraphQL `errors` array and no data, `getStaticProps` returns the props with `frontendSettings: undefined` and a revalidate time, and nothing throws. The page then renders without settings (the settings provider hands `null` on; what a page without settings does is FE-402), and the server keeps that page for the revalidate time. Routes: the suggestion form pages.
- **What it should do:** throw when the answer has no settings, so that Next.js answers 500 and shows the 500 page.
- **Where:** `pages/ort-vorschlagen.tsx › getStaticProps`, `pages/suggest-a-location.tsx › getStaticProps`, `pages/veranstaltung-vorschlagen.tsx › getStaticProps`
- **Proven by:** `test/pages/backend-errors.test.ts › a GraphQL errors answer: pages that need only the settings answer 500, not a page without settings [BUG] FE-1309 a GraphQL error while a suggestion form page renders answers 500, not a page without settings`
