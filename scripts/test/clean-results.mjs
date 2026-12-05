#!/usr/bin/env node
/**
 * clean-results – removes the test-run folders of a closed round, and on request the test builds.
 *
 *   node scripts/test/clean-results.mjs [<round> …] [--except <prefix> …] [--builds] [--yes]
 *
 * A round's runs use run ids `<round>` or `<round>-<step…>` (CM_TEST_RUN_ID), and every run writes
 * its reports into a folder of that name: test-results/<round> and test-results/<round>-* are cleaned.
 * Without --yes the script only lists them with their sizes (dry run); with --yes it deletes them.
 * It never touches files directly in test-results/ or the folders of other run ids.
 *
 * --builds additionally takes the build folders of the test layers: .next-pagetest (page tests), .next-testbuild (test:build),
 * .next-pagecov (coverage), .next-e2ecov (e2e coverage) and .next-e2e (end-to-end tests). They belong to no round and the next
 * run builds them again, so use it only while no test run and no other session's run is going.
 * It works without a round name too. The site's own build folder (.next) is never touched.
 *
 * Run it when the round is closed: after the handover is committed and no run of the round is
 * still going.
 * A shorter round name also matches a longer one (`next` matches `next-deps-wp1`): check the dry
 * run and exclude the other round with --except <prefix> (same matching rule).
 * CLEAN_RESULTS_ROOT points the script at another base directory (its test uses a temporary one).
 */
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The build folders of the test layers (NEXT_DIST_DIR in playwright.config.ts and run-e2e.mjs). */
export const TEST_BUILDS = [
  ".next-pagetest",
  ".next-pagecov",
  ".next-e2e",
  ".next-e2ecov",
  ".next-testbuild",
];

const belongsTo = (name, prefix) =>
  name === prefix || name.startsWith(`${prefix}-`);

/** The folder names of the given rounds (`<round>` itself or `<round>-…`), minus the excluded prefixes. */
export function roundFolders(names, rounds, except = []) {
  return names.filter(
    (name) =>
      rounds.some((round) => belongsTo(name, round)) &&
      !except.some((prefix) => belongsTo(name, prefix))
  );
}

function sizeOf(path) {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return 0; // a dangling link
  if (!stat.isDirectory()) return stat.size;
  return readdirSync(path).reduce(
    (sum, entry) => sum + sizeOf(join(path, entry)),
    0
  );
}

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const subfolders = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory())
    : [];

function main(argv) {
  const usage =
    "usage: node scripts/test/clean-results.mjs [<round> …] [--except <prefix> …] [--builds] [--yes]\n" +
    "       a round name or --builds is required";
  const root = process.env.CLEAN_RESULTS_ROOT
    ? resolve(process.env.CLEAN_RESULTS_ROOT)
    : resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const results = join(root, "test-results");
  let yes = false;
  let builds = false;
  const rounds = [];
  const except = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--yes") yes = true;
    else if (argv[i] === "--builds") builds = true;
    else if (argv[i] === "--except") except.push(argv[++i] ?? "");
    else rounds.push(argv[i]);
  }
  const invalid = [...rounds, ...except].filter(
    (r) => !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(r)
  );
  if (invalid.length > 0) {
    console.error(`invalid round name: ${invalid.join(", ")}`);
    console.error(usage);
    return 2;
  }
  if (rounds.length === 0 && !builds) {
    console.error(usage);
    return 2;
  }

  // label: what the list prints; path: what is deleted
  const found = roundFolders(subfolders(results), rounds, except)
    .sort()
    .map((name) => ({
      label: `test-results/${name}`,
      path: join(results, name),
    }));
  if (builds) {
    for (const name of TEST_BUILDS) {
      if (existsSync(join(root, name)))
        found.push({ label: name, path: join(root, name) });
    }
  }
  if (found.length === 0) {
    console.log(
      `nothing to clean: no run folders of ${rounds.join(", ") || "any round"}${builds ? " and no test builds" : ""}`
    );
    return 0;
  }

  let total = 0;
  for (const { label, path } of found) {
    const size = sizeOf(path);
    total += size;
    console.log(`  ${label}  ${mb(size)}`);
  }
  if (!yes) {
    console.log(
      `${found.length} folders, ${mb(total)} – dry run; add --yes to delete them`
    );
    return 0;
  }
  for (const { path } of found) rmSync(path, { recursive: true, force: true });
  console.log(`deleted ${found.length} folders, ${mb(total)}`);
  return 0;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = main(process.argv.slice(2));
}
