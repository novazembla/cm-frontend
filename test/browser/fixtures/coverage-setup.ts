/** Coverage run: starts the cache of the report empty (the web server command has already emptied the V8 dump folders). */
export default async function coverageSetup() {
  const { CoverageReport } = await import("monocart-coverage-reports");
  const { mcrOptions } = await import("../../support/coverage-mcr.mjs");
  new CoverageReport(mcrOptions()).cleanCache();
}
