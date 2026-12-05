// Preloaded into the Node processes of a coverage run (via NODE_OPTIONS, coverage runs only): `next build` with its
// workers, and the production server. `NODE_V8_COVERAGE` writes a process's coverage when it exits, but these
// processes are often stopped by a signal, which skips that write. So:
// - on SIGTERM or SIGINT the process exits normally (and writes its coverage); `next build` ends its static workers
//   with SIGINT. This handler exits at once, so Next's own SIGTERM and SIGINT handlers (cleanup before exit) do not run
//   in a coverage run.
// - the server (CM_COVERAGE_PID_DIR is set for it) also writes its coverage on SIGUSR2: `v8.takeCoverage()` writes a
//   file and resets the counters, so the files of one process add up. It leaves a marker file, so the global teardown
//   knows the signal was handled.
const fs = require("node:fs");
const path = require("node:path");
const v8 = require("node:v8");

if (process.env.NODE_V8_COVERAGE) {
  process.on("SIGTERM", () => process.exit(143));
  process.on("SIGINT", () => process.exit(130));
}

const dir = process.env.CM_COVERAGE_PID_DIR;
if (dir && process.env.NODE_V8_COVERAGE) {
  const pids = path.join(dir, "pids");
  const acks = path.join(dir, "acks");
  fs.mkdirSync(pids, { recursive: true });
  fs.mkdirSync(acks, { recursive: true });
  const pidFile = path.join(pids, String(process.pid));
  fs.writeFileSync(pidFile, "");
  // a pid file only exists while its process lives, so the teardown never signals a process it does not own
  process.on("exit", () => fs.rmSync(pidFile, { force: true }));
  let taken = 0;
  process.on("SIGUSR2", () => {
    v8.takeCoverage();
    taken += 1;
    fs.writeFileSync(path.join(acks, `${process.pid}-${taken}`), "");
  });
}
