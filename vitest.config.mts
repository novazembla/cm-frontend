import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";
import { exclude, include } from "./test/support/coverage-include.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const runId = process.env.CM_TEST_RUN_ID;
// `test:coverage:total` only: the same run under the Monocart provider, which writes the raw data the merged total needs
// (the `coverage` figure stays the one of the default provider; docs/testing/README.md, "Coverage")
const monocart = process.env.CM_COVERAGE_MCR === "1";

export default defineConfig({
  // the app's tsconfig uses `jsx: "react-jsx"` (required by Next.js); tests compile JSX themselves with the same runtime
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    alias: [{ find: /^~\//, replacement: `${root}` }],
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
    // Playwright-only directories: they hold *.spec.ts files and use another runner
    exclude: [...configDefaults.exclude, "test/browser/**", "test/e2e/**"],
    setupFiles: ["test/setup.ts"],
    // a page rendered in the whole app shell takes seconds when other runs load the machine; the default of 5 s then
    // fails tests that are only slow. No assertion depends on this limit (`waitFor` keeps its own, shorter one).
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // config/index.ts and the Apollo client read these at import time; loopback only, never contacted
    env: {
      NEXT_PUBLIC_API_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_MAP_JSON_URL: "http://127.0.0.1:9/map.json",
    },
    css: false,
    // `npm run test:coverage` only; docs/testing/coverage-exclusions.md lists every excluded path and why
    coverage: {
      ...(monocart
        ? {
            provider: "custom" as const,
            customProviderModule: "vitest-monocart-coverage",
          }
        : { provider: "v8" as const }),
      reportOnFailure: true,
      reportsDirectory: `${root}test-results/${runId || "local"}/${monocart ? "coverage-jsdom-vitest" : "coverage"}`,
      // html: browsable report (coverage/index.html); lcovonly: lcov.info for editor gutters
      reporter: ["json-summary", "json", "text-summary", "html", "lcovonly"],
      // the include set is shared with the Monocart config (mcr.config.mjs); docs/testing/coverage-exclusions.md
      include,
      exclude,
    },
  },
});
