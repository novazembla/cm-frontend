import type { Page } from "@playwright/test";

/** True in a coverage run (`npm run test:coverage:browser`, `test:coverage:e2e`); the fixtures behave as before otherwise. */
export const coverageOn = process.env.CM_COVERAGE === "1";

type Report = { add(data: unknown[]): Promise<unknown> };
let report: Promise<Report> | undefined;

/** One Monocart handle per worker process; all workers write into the cache folder of the run (docs/testing/README.md, "Coverage"). */
async function sharedReport(): Promise<Report> {
  report ??= (async () => {
    const { CoverageReport } = await import("monocart-coverage-reports");
    const { mcrOptions } = await import("../../support/coverage-mcr.mjs");
    return new CoverageReport(mcrOptions());
  })();
  return report;
}

/**
 * Runs the test body with V8 coverage switched on for the page, then hands the page's scripts to Monocart.
 * Coverage stays on across navigations. Other tabs of the context are not measured.
 */
export async function withPageCoverage(
  page: Page,
  run: () => Promise<void>
): Promise<void> {
  if (!coverageOn) return run();
  const { isClientEntry } = await import("../../support/coverage-mcr.mjs");
  const layer = process.env.CM_COVERAGE_LAYER ?? "browser";
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  try {
    await run();
  } finally {
    try {
      const entries = (await page.coverage.stopJSCoverage()).filter((e) =>
        isClientEntry(layer, e.url)
      );
      if (entries.length) await (await sharedReport()).add(entries);
    } catch {
      // the page was closed by the test: nothing to collect
    }
  }
}
