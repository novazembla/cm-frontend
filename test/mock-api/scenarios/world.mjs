// The world scenario: the recorded answers of the seed's API (test/fixtures/world/recorded/) plus the hand-written ones
// (test/fixtures/world/manual/). A query is answered only for the variables it was recorded with; any other variables
// are reported as unmatched with the canonical variables in the message.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WORLD_DIR,
  readJson,
  readRecorded,
} from "../../fixtures/world/files.mjs";
import { createLookup } from "../../fixtures/world/lookup.mjs";
import { createImageStatus } from "../../fixtures/world/manual/imageStatus.mjs";
import { success } from "../../fixtures/world/manual/mutations.mjs";

const worldDir = WORLD_DIR;

// CM_WORLD_RECORDED_DIR points the scenario at another recorded directory (the mock's own test uses it).
export async function buildWorld({
  recordedDir = process.env.CM_WORLD_RECORDED_DIR,
  manualDir = join(worldDir, "manual"),
} = {}) {
  const lookup = createLookup(readRecorded(recordedDir));
  const graphql = {};
  for (const key of lookup.keys())
    graphql[key] = (variables) => lookup.answer(key, variables);

  // manual handlers win over recorded ones
  graphql.imageStatus = createImageStatus();
  graphql.suggestion = success.suggestion;
  graphql.eventSuggestion = success.eventSuggestion;

  const geojsonFile = join(
    recordedDir ?? join(worldDir, "recorded"),
    "geojson.json"
  );
  const sitemapDir = join(manualDir, "sitemaps");
  const sitemaps = {};
  if (existsSync(sitemapDir)) {
    for (const name of readdirSync(sitemapDir).sort())
      sitemaps[name] = readFileSync(join(sitemapDir, name), "utf8");
  }
  return {
    graphql,
    // handlers with state of their own: the mock makes new ones for every test, so tests do not share their counters
    perTest: () => ({ imageStatus: createImageStatus() }),
    geojson: existsSync(geojsonFile) ? readJson(geojsonFile) : undefined,
    sitemaps,
    suggestionImage: readJson(join(manualDir, "suggestionImage.json")),
  };
}
