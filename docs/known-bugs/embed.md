# Known bugs: embed

Rules: `docs/known-bugs/README.md`.

## Embedded map

### FE-701 The embedded map pages are never renewed
- **Severity:** medium
- **Class:** DATA
- **Module:** embed
- **Pattern:** `revalidate-in-props`
- **What the code does:** `getStaticProps` of both embedded map routes puts `revalidate: 300` inside `props`, not next to it. Next.js reads it from the result, so the pages are generated once and never renewed: changed settings (terms, taxonomies, the centre) reach an embedded map only with the next deployment.
- **What it should do:** return `revalidate: 300` beside `props`, as the embed creators do.
- **Where:** `pages/embed/search/[filter].tsx › getStaticProps`, `pages/embed/search/index.tsx › getStaticProps`
- **Proven by:** `test/embed/static-props.test.ts › embedded map route embed/search/[filter] [BUG] FE-701 asks Next.js to renew the page every 5 minutes`; the twin: `test/embed/static-props.test.ts › embedded map route embed/search [BUG] FE-701 asks Next.js to renew the page every 5 minutes`

### FE-717 The embedded map ignores the accessibility filter
- **Severity:** medium
- **Class:** DATA
- **Module:** embed
- **What the code does:** the search's embed code carries every filter of the map filter, among them `tacc` (accessibility). The embedded map reads only `toi`, `too`, `ta`, `s`, `ids` and `and`, so an embedded search that filters by accessibility shows every location.
- **What it should do:** apply `tacc` like the other term filters.
- **Where:** `components/modules/locationsEmbed.tsx › ModuleComponentLocationsEmbed`
- **Proven by:** `test/embed/embedded-map.test.tsx › embedded map: the filter segment [BUG] FE-717 the accessibility filter of the search is applied (tacc)`
