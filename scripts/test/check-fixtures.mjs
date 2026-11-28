// Checks the mock data world (test/fixtures/world/) against the app's GraphQL documents.
//   node scripts/test/check-fixtures.mjs [--strict]
// Also run as a Vitest file (test/fixtures/world/world.test.ts), so `npm test` and the gate include it.
//
// "Empty" mode (no recorded query file yet) checks the extraction of the documents, their keys, the record set and the
// manual answers. "Strict" mode (any recorded file exists, or `--strict`) adds: a fresh recorded file for every query,
// every answer walked against its document, and the content rules.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  FRONTEND_ROOT,
  extractDocuments,
  validateAnswer,
} from "../../test/fixtures/world/documents.mjs";
import {
  WORLD_DIR,
  fileOfKey,
  readJson,
  readRecorded,
} from "../../test/fixtures/world/files.mjs";
import {
  CSV_SLUG,
  MOCK_ORIGIN,
  findRealClockLeaks,
  findVolatile,
  walkValues,
} from "../../test/fixtures/world/normalize.mjs";
import { canonical } from "../../test/fixtures/world/lookup.mjs";
import {
  EXPECTED_KEYS,
  MANUAL_KEYS,
  buildIntents,
  readPin,
  recordSetHash,
} from "../../test/fixtures/world/record-set.mjs";
import * as imageStatus from "../../test/fixtures/world/manual/imageStatus.mjs";
import * as mutations from "../../test/fixtures/world/manual/mutations.mjs";

/**
 * @param {{ root?: string, worldDir?: string, strict?: boolean }} [options]
 * @returns {{ errors: string[], mode: "empty" | "strict", documents: Array<{ key: string, kind: string, file: string, name: string, sha: string }> }}
 */
export function checkFixtures({
  root = FRONTEND_ROOT,
  worldDir = WORLD_DIR,
  strict,
} = {}) {
  const errors = [];
  const recordedDir = join(worldDir, "recorded");
  const recorded = readRecorded(recordedDir);
  const mode = strict || Object.keys(recorded).length > 0 ? "strict" : "empty";

  // 1. extract and key
  const extracted = extractDocuments(root);
  errors.push(...extracted.errors.map((e) => `extraction: ${e}`));
  const documents = extracted.documents;
  const byKey = new Map();
  for (const d of documents) {
    if (byKey.has(d.key))
      errors.push(
        `key "${d.key}" is used by two documents (${byKey.get(d.key).file} › ${byKey.get(d.key).name} and ${d.file} › ${d.name})`
      );
    byKey.set(d.key, d);
  }
  for (const key of EXPECTED_KEYS)
    if (!byKey.has(key))
      errors.push(
        `expected document "${key}" not found in the app (record-set.mjs › EXPECTED_KEYS)`
      );
  for (const d of documents) {
    if (!EXPECTED_KEYS.includes(d.key))
      errors.push(
        `new document "${d.key}" (${d.file} › ${d.name}): add it to record-set.mjs, and a recording or a manual answer`
      );
  }

  // 2. the record set names only query documents that are recorded
  for (const key of new Set(
    buildIntents({ pin: readPin(root) }).map((i) => i.key)
  )) {
    const d = byKey.get(key);
    if (!d) errors.push(`record set: key "${key}" has no document`);
    else if (d.kind !== "query" || MANUAL_KEYS.includes(key))
      errors.push(`record set: "${key}" is not a recorded query`);
  }

  // 3. manual answers: every mutation and imageStatus, shaped like their documents
  for (const key of MANUAL_KEYS) {
    const d = byKey.get(key);
    if (!d) {
      errors.push(`manual answer for "${key}" has no document`);
      continue;
    }
    const answers = [];
    if (key === "imageStatus") {
      const handler = imageStatus.createImageStatus();
      for (let i = 0; i < 3; i++)
        answers.push(handler(imageStatus.sampleVariables));
    } else if (mutations.success[key]) {
      answers.push(mutations.success[key](mutations.sampleVariables));
      const failure = mutations.validationErrors[key];
      if (!failure?.errors?.length)
        errors.push(`manual "${key}": validation-error answer has no errors`);
    } else errors.push(`manual "${key}": no handler`);
    for (const data of answers)
      for (const p of validateAnswer(d.ast, data))
        errors.push(`manual "${key}": ${p}`);
  }
  for (const d of documents) {
    if (d.kind === "mutation" && !MANUAL_KEYS.includes(d.key))
      errors.push(`mutation "${d.key}" needs a manual answer`);
  }

  // 4. recorded files (strict) and orphans (always)
  for (const key of Object.keys(recorded)) {
    const d = byKey.get(key);
    if (!d)
      errors.push(
        `recorded/${fileOfKey(key)}: no document has the key "${key}" (orphan)`
      );
    else if (MANUAL_KEYS.includes(key))
      errors.push(
        `recorded/${fileOfKey(key)}: "${key}" is answered by hand, not recorded`
      );
  }
  const imageFiles = new Set(
    existsSync(join(worldDir, "images"))
      ? readdirSync(join(worldDir, "images"))
      : []
  );
  if (mode === "strict") {
    const recordedKeys = new Set(
      buildIntents({ pin: readPin(root) }).map((i) => i.key)
    );
    for (const key of recordedKeys) {
      const d = byKey.get(key);
      const file = recorded[key];
      if (!d) continue;
      if (!file) {
        errors.push(`recorded/${fileOfKey(key)}: missing (re-record)`);
        continue;
      }
      if (file.key !== key)
        errors.push(`recorded/${fileOfKey(key)}: key says "${file.key}"`);
      if (file.documentSha !== d.sha)
        errors.push(
          `recorded/${fileOfKey(key)}: stale, the document changed (re-record)`
        );
      if (!Array.isArray(file.entries) || file.entries.length === 0) {
        errors.push(`recorded/${fileOfKey(key)}: no entries`);
        continue;
      }
      const seen = new Set();
      for (const entry of file.entries) {
        const id = canonical(entry.variables);
        if (seen.has(id))
          errors.push(
            `recorded/${fileOfKey(key)} › ${entry.label ?? "?"}: the same variables as an earlier entry (${id.slice(0, 80)})`
          );
        seen.add(id);
        const where = `recorded/${fileOfKey(key)} › ${entry.label ?? "?"}`;
        if (!entry.label || entry.variables === undefined)
          errors.push(`${where}: entry needs label and variables`);
        if (entry.status !== undefined && entry.status !== 200) continue;
        if (entry.data === undefined && !entry.errors)
          errors.push(`${where}: neither data nor errors`);
        for (const p of validateAnswer(d.ast, entry.data))
          errors.push(`${where}: ${p}`);
        for (const p of findVolatile(entry)) errors.push(`${where}: ${p}`);
        for (const p of findRealClockLeaks(entry))
          errors.push(`${where}: ${p}`);
        walkValues(entry, (v, path) => {
          if (path.endsWith("__typename") && (typeof v !== "string" || !v))
            errors.push(`${where}: ${path}: __typename is not a string`);
          if (typeof v !== "string") return;
          if (CSV_SLUG.test(v))
            errors.push(`${where}: ${path}: unnormalised CSV event slug`);
          for (const m of v.matchAll(
            new RegExp(
              `${MOCK_ORIGIN.replaceAll(".", "\\.")}/images/([^"'\\s)<>]+)`,
              "g"
            )
          )) {
            if (!imageFiles.has(m[1]))
              errors.push(
                `${where}: ${path}: image "${m[1]}" is not in images/`
              );
          }
        });
      }
    }
    if (!existsSync(join(recordedDir, "geojson.json")))
      errors.push("recorded/geojson.json: missing");
    else {
      for (const p of findVolatile(readJson(join(recordedDir, "geojson.json"))))
        errors.push(`recorded/geojson.json: ${p}`);
    }
    const metaFile = join(recordedDir, "_meta.json");
    if (!existsSync(metaFile)) errors.push("recorded/_meta.json: missing");
    else {
      const meta = readJson(metaFile);
      if (meta.pin !== readPin(root))
        errors.push(
          "recorded/_meta.json: pin differs from PINNED_NOW (test/browser/fixtures/clock.ts); re-record"
        );
      if (
        meta.recordSet !== recordSetHash(buildIntents({ pin: readPin(root) }))
      )
        errors.push(
          "recorded/_meta.json: recordSet differs from the record set (record-set.mjs changed); re-record"
        );
    }
  }

  return {
    errors,
    mode,
    documents: documents.map(({ key, kind, file, name, sha }) => ({
      key,
      kind,
      file,
      name,
      sha,
    })),
  };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const report = checkFixtures({ strict: process.argv.includes("--strict") });
  console.log(
    `check-fixtures (${report.mode}): ${report.documents.length} documents`
  );
  for (const d of report.documents)
    console.log(
      `  ${d.key.padEnd(28)} ${d.kind.padEnd(8)} ${d.file} › ${d.name}`
    );
  for (const e of report.errors) console.log(`ERROR ${e}`);
  console.log(
    report.errors.length
      ? `RESULT: ${report.errors.length} problem(s)`
      : "RESULT: OK"
  );
  process.exit(report.errors.length ? 1 : 0);
}
