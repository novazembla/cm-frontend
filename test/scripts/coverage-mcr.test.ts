// @vitest-environment node
/**
 * Self-check of the path rules of the coverage reports (`test/support/coverage-mcr.mjs`): which scripts of a page are
 * the app's own client code, and which repo file a source path of a sourcemap names. Samples are taken from real
 * builds: webpack (Next.js 14, `next dev` modules) and Turbopack (Next.js 16, `.next-pagecov/static/chunks`).
 * Read-only.
 */
import { describe, expect, it } from "vitest";
import {
  isClientEntry,
  normalizeSourcePath,
  REPO_ROOT,
} from "../support/coverage-mcr.mjs";

describe("normalizeSourcePath", () => {
  it.each([
    [
      "webpack client build",
      "_N_E/components/modules/tour.tsx",
      "components/modules/tour.tsx",
    ],
    [
      "webpack server build",
      "frontend/pages/tour/[slug].tsx",
      "pages/tour/[slug].tsx",
    ],
    [
      "webpack with a scheme",
      "webpack://_N_E/./components/modules/tour.tsx",
      "components/modules/tour.tsx",
    ],
    [
      "webpack-internal module",
      "webpack-internal:///(app-pages-browser)/./hooks/useSSRSaveMediaQuery.ts",
      "hooks/useSSRSaveMediaQuery.ts",
    ],
    [
      "dev server query",
      "components/ui/Card.tsx-1a2b",
      "components/ui/Card.tsx",
    ],
    [
      "Turbopack with a scheme",
      "turbopack:///[project]/components/modules/tour.tsx",
      "components/modules/tour.tsx",
    ],
    [
      "Turbopack, scheme dropped",
      "[project]/pages/tour/[slug].tsx",
      "pages/tour/[slug].tsx",
    ],
    [
      "Turbopack, a service",
      "turbopack:///[project]/services/ignoreAbort.ts",
      "services/ignoreAbort.ts",
    ],
    [
      "Turbopack, a dependency stays named as such",
      "turbopack:///[project]/node_modules/@ark-ui/react/dist/components/field/field.js",
      "node_modules/@ark-ui/react/dist/components/field/field.js",
    ],
    [
      "an absolute path of this checkout",
      `${REPO_ROOT}/utils/sanitizeHtml.ts`,
      "utils/sanitizeHtml.ts",
    ],
  ])("%s", (_name, input, expected) => {
    expect(normalizeSourcePath(input)).toBe(expected);
  });

  it("leaves the Turbopack and Next.js runtime outside the repo's folders", () => {
    expect(
      normalizeSourcePath(
        "turbopack:///[turbopack]/browser/runtime/base/runtime-base.ts"
      )
    ).not.toMatch(/^(components|pages|hooks)\//);
    expect(
      normalizeSourcePath("turbopack:///[next]/entry/page-loader.ts")
    ).not.toMatch(/^(components|pages|hooks)\//);
  });
});

describe("isClientEntry", () => {
  const origin = "http://127.0.0.1:4501";

  it.each([
    ["a Turbopack chunk", `${origin}/_next/static/chunks/00bas613iqepk.js`],
    [
      "a Turbopack chunk with a dash",
      `${origin}/_next/static/chunks/093fnsjiwbp-1.js`,
    ],
    [
      "a webpack page chunk",
      `${origin}/_next/static/chunks/pages/tour/%5Bslug%5D-3f2a9c1d.js`,
    ],
    [
      "a webpack shared chunk",
      `${origin}/_next/static/chunks/874-0a1b2c3d4e5f.js`,
    ],
  ])("page tests count %s", (_name, url) => {
    expect(isClientEntry("browser", url)).toBe(true);
  });

  it.each([
    [
      "the webpack framework",
      `${origin}/_next/static/chunks/framework-5c8d.js`,
    ],
    ["the webpack main bundle", `${origin}/_next/static/chunks/main-1f2e.js`],
    ["the polyfills", `${origin}/_next/static/chunks/polyfills-42b3.js`],
    ["the webpack runtime", `${origin}/_next/static/chunks/webpack-9a8b.js`],
    ["a file outside the chunks folder", `${origin}/_next/static/css/0abc.css`],
    ["an inline script", "http://127.0.0.1:4501/"],
    ["the map container", "http://127.0.0.1:4590/culturemap.json"],
  ])("page tests skip %s", (_name, url) => {
    expect(isClientEntry("browser", url)).toBe(false);
  });

  it("the e2e layer reads the same chunks as the page tests (production build, client only)", () => {
    expect(
      isClientEntry(
        "e2e",
        "http://127.0.0.1:4502/_next/static/chunks/00bas613iqepk.js"
      )
    ).toBe(true);
    expect(
      isClientEntry(
        "e2e",
        "http://127.0.0.1:4502/_next/static/chunks/framework-5c8d.js"
      )
    ).toBe(false);
  });

  it("the e2e layer no longer takes dev-server modules", () => {
    expect(
      isClientEntry(
        "e2e",
        "webpack-internal:///(app-pages-browser)/./components/modules/tour.tsx"
      )
    ).toBe(false);
  });
});
