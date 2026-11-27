The monorepo's dev seed has been changed so that every content page linked from the main
navigation, the footer and the home page exists on a fresh seed (monorepo commit 9d1925bf on
`staging`, "seed: content pages the public website links to"). This answers
`work/seed-pages-request.md`.

What the seed now holds (all published, titles in both languages, short body):

| Page | slug.de | slug.en | Change |
|---|---|---|---|
| Inhalte vorschlagen / Suggest content | inhalte-vorschlagen | suggest-content | new |
| Über die Kulturkarte / About the Culture Map | ueber-die-kulturkarte | about-the-culture-map | new |
| Barrierefreiheit / Accessibility information | barrierefreiheit | accessibility-information | new |
| Orte einbinden / Embed locations | orte-einbinden | embed-locations | new |
| Nutzungshinweise / How to use | nutzungshinweise | usage-guidance | slug.en was how-to-use |
| Datenschutz / Privacy information | datenschutzinformation | privacy-information | slug.de was datenschutz |
| Impressum / Imprint | impressum | imprint | unchanged |
| Kultur in Lichtenberg / Culture Map Project | kultur-in-lichtenberg | culture-map-project | unchanged |

The seed now holds 39 pages instead of 35. Page ids after the four new site pages have moved
(the new pages are created right after Datenschutz, before the feature and content pages),
so any recorded answer or test that uses a page id or the page list order may change.
The monorepo's dev-seed test pins all eight slug pairs.

Your task:
1. Read CLAUDE.md and the frontend's docs on the recorded world (test/fixtures/world/,
   record-set.mjs) to find how the world is recorded. Re-seed the monorepo API with the dev seed
   at commit 9d1925bf or later and re-record the world from it.
2. Review the diff of test/fixtures/world/recorded/: expect the new and renamed pages, and
   shifted page ids and counts; anything else is unexpected and needs a look before going on.
3. Run test/browser/world/missing-pages.spec.ts: the [BUG] tests FE-101 … FE-109 should now pass.
   For each that passes, close the bug per the frontend's bug policy (delete its entry from
   docs/known-bugs/pages.md and turn the [BUG] test into a normal green test, or as the policy says).
   Any that still fail: report which and why, don't close them.
4. Run the frontend's full test command and report whether there are regressions from the new
   recording (e.g. tests that relied on page ids, the page count or the old slugs how-to-use /
   datenschutz).

Open points for the owner, not for you to decide:
- The "Inhalte vorschlagen" page body is plain text; it has no buttons/links to the two
  suggestion forms yet (the German form paths were not known on the monorepo side). If the
  page needs them, say which paths, and the seed can add the links.

  OWNER: inhalte-vorschlagen has a dirty overridde in the ModuleComponentPage so it renderes those links. 

- The English nav links to /suggest-a-location instead of /en/page/suggest-content; the seed
  holds the slug suggest-content as proposed anyway.

  OWNER: that's probably the same overwrite.