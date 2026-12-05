// Reads the recorded files from disk (shared by the mock scenario, the jsdom loader and the fixture check).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const WORLD_DIR = dirname(fileURLToPath(import.meta.url));

/** The file name of an operation key: ":" is "__". */
export const fileOfKey = (key) => `${key.replaceAll(":", "__")}.json`;
export const keyOfFile = (name) =>
  name.replace(/\.json$/, "").replaceAll("__", ":");

export const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/** The recorded query files by operation key. `_meta.json` and `geojson.json` are not queries. A missing directory gives `{}`. */
export function readRecorded(dir = join(WORLD_DIR, "recorded")) {
  const files = {};
  if (!existsSync(dir)) return files;
  for (const name of readdirSync(dir).sort()) {
    if (
      !name.endsWith(".json") ||
      name.startsWith("_") ||
      name === "geojson.json"
    )
      continue;
    files[keyOfFile(name)] = readJson(join(dir, name));
  }
  return files;
}
