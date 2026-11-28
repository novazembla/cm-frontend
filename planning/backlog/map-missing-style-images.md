# Backlog: the map handles icons the base map style cannot find

Status: backlog, not planned. Seen by the owner in the browser console on 2026-11-28 (round `cluster-zoom`, `npm run dev`). The causes in the base map (style, tilemaker config, sprite) are in the map repo's backlog: `../map/planning/backlog/map-style-icons.md`. This entry is the frontend's part: how the site behaves when the style asks for an icon the sprite does not have, whatever the map repo fixes.

## What happens today
- maplibre warns in the console once per missing icon: `Image "<name>" could not be loaded. Please make sure you have added the image before it is needed with map.addImage(), resolved it with map.setMissingStyleImageResolver(), or included it in a "sprite" property in your style.` Seen: `_11`, `town_hall_11`, `bollard_11`, `bicycle_parking_11`, `recycling_11`, `hackerspace_11`.
- The point of interest is drawn without its icon. `services/CultureMap.ts › init` sets no handler for a missing image.
- Any later gap in a new style or sprite shows up the same way, unnoticed outside a console.

## What the frontend could do
- **Resolve missing icons:** in `CultureMap.init`, answer maplibre's missing-image request (`map.setMissingStyleImageResolver`, or the `styleimagemissing` event with `map.addImage`) with a placeholder, once per name: an empty 1 px image (no icon, as today, without the warning) or a neutral dot. The choice is the owner's.
- **Keep gaps visible to us:** collect the names that were resolved, and report them where a developer sees them (one console line in development, or the test rig: a page test on the real map style, `mapStyle: "real"`, that lists the resolved names so a new gap fails a check or shows in the run report). Without this, a placeholder would hide real gaps in the sprite.
- **Not a reason to stop fixing the base map:** the names should still be fixed in `../map` (style fallback, tilemaker classes, sprite).

## Open for the owner
- Placeholder: empty (no icon) or a dot.
- Where the names of resolved icons are reported: development console only, or also a check in the page tests.
