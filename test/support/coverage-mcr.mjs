// Options of the Monocart coverage reports (monocart-coverage-reports) for every coverage layer.
// `mcr.config.mjs` (read by vitest-monocart-coverage) and the Playwright coverage code both build their options here.
//
// Layers (CM_COVERAGE_LAYER; the output folder is CM_COVERAGE_DIR, an absolute path):
// - jsdom   : the jsdom tests under the Monocart provider; writes only the raw data, for the merged total
// - browser : the page tests of the main pass (client code from the pages, server code from the V8 dumps of Next.js)
// - e2e     : the end-to-end tests
// - total   : merges the raw data of the other layers (CM_COVERAGE_INPUT, a path list)
import { existsSync, readFileSync } from "node:fs";
import { delimiter, dirname, extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isCovered } from "./coverage-include.mjs";

export const REPO_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../.."
);

/** The folders of the include set, for the files no test reached. */
const SOURCE_DIRS = [
  "components",
  "pages",
  "hooks",
  "provider",
  "services",
  "utils",
  "config",
  "theme",
  "graphql",
];

/**
 * `webpack://_N_E/./components/X.tsx` (client build), `webpack://frontend/./components/X.tsx` (server build),
 * `turbopack:///[project]/components/X.tsx` (Turbopack) → `components/X.tsx`. Monocart may have dropped the scheme
 * and the `./` by the time it calls this. Turbopack's own runtime (`[turbopack]/…`, `[next]/…`) is left as it is: it
 * is not in the include set.
 */
export const normalizeSourcePath = (p) =>
  p
    .replace(/^turbopack:\/\/\//, "")
    .replace(/^\[project\]\//, "")
    .replace(/^webpack:\/\/[^/]*\/(?:\.\/)?/, "")
    .replace(/^webpack-internal:\/\/\/(?:\([^)]*\)\/)?/, "")
    .replace(/^(?:_N_E|frontend)\//, "")
    .replace(/^\.\//, "")
    // the dev server's maps name a source `File.tsx?1a2b`; Monocart turns the query into `-1a2b`
    .replace(/(\.[a-z]+)-[0-9a-f]{4}$/, "$1")
    .replace(REPO_ROOT.split("\\").join("/") + "/", "");

/** The sourcemap of a built file is read from the build folder: no server runs when the report is made. */
const mapResolver = (distDir) => async (url, defaultResolver) => {
  const m = /^https?:\/\/127\.0\.0\.1:\d+\/_next\/(.+)$/.exec(url);
  if (m) {
    const file = resolve(REPO_ROOT, distDir, decodeURIComponent(m[1]));
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  }
  return defaultResolver(url);
};

/** A file no test reached is a TypeScript file; Monocart needs JavaScript with a sourcemap to count its statements. */
const transformer = async (entry) => {
  const { transform } = await import("esbuild");
  const file = fileURLToPath(entry.url);
  const result = await transform(entry.source, {
    loader: extname(file) === ".tsx" ? "tsx" : "ts",
    jsx: "automatic",
    sourcemap: true,
    sourcefile: relative(REPO_ROOT, file).split("\\").join("/"),
    format: "esm",
  });
  entry.source = result.code;
  entry.sourceMap = JSON.parse(result.map);
};

/** @returns {import("monocart-coverage-reports").CoverageReportOptions} */
export function mcrOptions({
  layer = process.env.CM_COVERAGE_LAYER ?? "jsdom",
  outputDir = process.env.CM_COVERAGE_DIR ??
    resolve(
      REPO_ROOT,
      "test-results",
      process.env.CM_TEST_RUN_ID ?? "local",
      `coverage-${layer}`
    ),
  distDir = process.env.CM_COVERAGE_DIST_DIR ?? ".next-pagecov",
} = {}) {
  const istanbul = ["json-summary", "json", "lcovonly", "text-summary", "html"];
  const raw = ["raw", { outputDir: "raw" }];
  const options = {
    name: `CultureMap frontend coverage (${layer})`,
    outputDir,
    // only the layer's own data goes into this folder; the cache of one run must not leak into the next
    reports:
      layer === "jsdom"
        ? [raw, "json-summary"]
        : layer === "total"
          ? istanbul
          : [...istanbul, raw],
    // what counts is decided on the final repo-relative path, the same for every layer
    outputFilter: (entry) => isCovered(entry.sourcePath),
    sourcePath: normalizeSourcePath,
    logging: "error",
  };
  const all = {
    dir: SOURCE_DIRS.map((d) => resolve(REPO_ROOT, d)),
    filter: (file) =>
      isCovered(relative(REPO_ROOT, file).split("\\").join("/")),
    transformer,
  };
  if (layer === "total") {
    const input = (process.env.CM_COVERAGE_INPUT ?? "")
      .split(delimiter)
      .filter(Boolean);
    return { ...options, inputDir: input, all };
  }
  return {
    ...options,
    entryFilter: (entry) =>
      layer === "jsdom"
        ? entry.url.startsWith("file://") &&
          !entry.url.includes("/node_modules/")
        : isClientEntry(layer, entry.url) ||
          (layer === "browser" && entry.url.includes(`/${distDir}/server/`)),
    sourceMapResolver: mapResolver(distDir),
    all,
  };
}

/**
 * A script of the app's own client code: the chunks of a production build (page tests and e2e coverage run alike),
 * not the framework, the polyfills or the webpack runtime. Turbopack names its chunks by hash, so they all count;
 * what is not the repo's code is dropped later by its source path.
 */
export const isClientEntry = (_layer, url) =>
  /\/_next\/static\/chunks\//.test(url) &&
  !/\/(?:framework|main|polyfills|webpack)-[^/]*\.js$/.test(url);
