// The files coverage counts, for every layer (jsdom, page tests, e2e, total).
// `vitest.config.mts` and `mcr.config.mjs` both read this module, so the reports count the same files.
import { globToRegExp } from "../../scripts/test/glob.mjs";

// The reason for every excluded path is in docs/testing/coverage-exclusions.md.

export const include = [
  "components/**/*.{ts,tsx}",
  "pages/**/*.{ts,tsx}",
  "hooks/**/*.{ts,tsx}",
  "provider/**/*.{ts,tsx}",
  "services/**/*.{ts,tsx}",
  "utils/**/*.{ts,tsx}",
  "config/**/*.{ts,tsx}",
  "theme/**/*.{ts,tsx}",
  "graphql/**/*.{ts,tsx}",
];

export const exclude = [
  // type declarations only
  "**/*.d.ts",
  // dead code: no importer anywhere
  "components/app/MapCustomSpiderify.ts",
  "components/forms/FieldHiddenShow.tsx",
  "hooks/useLocalStorage.tsx",
];

const toRegExps = (globs) => globs.map(globToRegExp);
const includeRes = toRegExps(include);
const excludeRes = toRegExps(exclude);

/** True when the repo-relative path (`/` separators) belongs to the counted set. */
export const isCovered = (relPath) =>
  includeRes.some((re) => re.test(relPath)) && !excludeRes.some((re) => re.test(relPath));
