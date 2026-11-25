# Known bugs: cross-cutting

Rules: `docs/known-bugs/README.md`.

## Lists

### FE-110 The location and event lists sort without a unique tie-breaker
- **Severity:** low
- **Class:** DATA
- **Module:** map, events
- **Pattern:** `order-without-tiebreaker`
- **What the code does:** the location list sends `orderBy [{ title_<lang>: "asc" }]` and the event list `orderBy [{ firstEventDate: "asc" }, { title_<lang>: "asc" }]`. Two items with the same sort values come back in no defined order, so the pages of a list (20 locations, 50 events) can skip or repeat such an item.
- **What it should do:** end every list request's `orderBy` with the unique `id`, so paging is stable.
- **Where:** `components/modules/locations.tsx › ModuleComponentLocations`, `components/modules/events.tsx › ModuleComponentEvents`
- **Proven by:** `test/map/order-tiebreak.test.tsx › list requests order by a unique tie-breaker [BUG] FE-110 the location list sorts by title and id, so paging never skips or repeats a location`

## Form fields

### FE-806 The text input field spreads a props object that carries `key`
- **Severity:** low
- **Class:** FORM-UI
- **Module:** map, suggestions
- **What the code does:** `FieldInput` puts `key: "key-<id>"` into the props object it spreads onto the input (`{...fieldProps}`). React logs an error on every render of a form with such a field ("A props object containing a "key" prop is being spread into JSX"); the render checks of the map page and the event list see it on `next dev`; both filters have such a field.
- **What it should do:** keep the key out of the spread props, or pass it directly to the element.
- **Where:** `components/forms/FieldInput.tsx › FieldInput`
- **Proven by:** `test/suggestions/field-input-key.test.tsx › text input field [BUG] FE-806 spreads no props object that carries a key into JSX`
