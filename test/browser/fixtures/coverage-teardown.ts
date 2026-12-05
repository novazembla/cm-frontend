import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Coverage run: asks the production server to write its V8 coverage (it may be stopped by force later), then makes
 * the report from the client data the workers collected and the V8 dumps of the build and of the server.
 * The run stays green whatever the report does; a failed report only prints a message.
 */
export default async function coverageTeardown() {
  try {
    const pidDir = process.env.CM_COVERAGE_V8_PIDS ?? "";
    // the e2e run has no production server to ask: only the client data the workers collected
    const pids =
      pidDir && existsSync(join(pidDir, "pids"))
        ? readdirSync(join(pidDir, "pids")).map(Number)
        : [];
    let signalled = 0;
    for (const pid of pids) {
      try {
        process.kill(pid, "SIGUSR2");
        signalled += 1;
      } catch {
        // the process is gone
      }
    }
    // each signalled process leaves one marker file once its coverage is on disk
    for (let waited = 0; signalled > 0 && waited < 20_000; waited += 100) {
      if (readdirSync(join(pidDir, "acks")).length >= signalled) break;
      await sleep(100);
    }

    const { CoverageReport } = await import("monocart-coverage-reports");
    const { mcrOptions } = await import("../../support/coverage-mcr.mjs");
    const mcr = new CoverageReport(mcrOptions());
    for (const dir of (process.env.CM_COVERAGE_V8_DIRS ?? "")
      .split(",")
      .filter(Boolean)) {
      if (existsSync(dir)) await mcr.addFromDir(dir);
    }
    const results = await mcr.generate();
    if (!results) console.log("coverage: no report was generated (no data)");
  } catch (error) {
    console.log(
      `coverage: the report failed: ${error instanceof Error ? error.stack : error}`
    );
  }
}
