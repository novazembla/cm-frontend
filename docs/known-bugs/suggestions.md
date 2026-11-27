# Known bugs: suggestion forms

Rules: `docs/known-bugs/README.md`.

## Location form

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

### FE-2401 Two dropped files turn the upload zone red with no text
- **Severity:** low
- **Class:** FORM-UI
- **Module:** suggestions
- **What the code does:** dropping two files at once is refused as "too many files", and the zone turns red for two seconds. That refusal has no text, so the visitor sees an empty red zone and does not learn why.
- **What it should do:** show a short message in both languages that only one image can be chosen, as for a file that is too large.
- **Where:** `components/forms/FieldImageUploader.tsx › FieldImageUploader`
- **Proven by:**
  - `test/suggestions/uploads.test.tsx › image upload (de) [BUG] FE-2401 two dropped files are refused with a message, not with a silent red zone`
  - `test/suggestions/uploads.test.tsx › image upload (en) [BUG] FE-2401 two dropped files are refused with a message, not with a silent red zone`

