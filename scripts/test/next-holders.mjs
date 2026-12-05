// Who has a Next.js process of this repo running in a build folder? `next dev` keeps <distDir>/dev/lock open for as long
// as it runs, and `next build` keeps <distDir>/lock open; both files are removed when the process ends, so a lock file
// nobody holds is a leftover and does not count. Only node processes count: a file-sync client may hold the lock file
// open for a moment too. `next start` takes no lock, so a production server is found another way: a node process whose
// working folder is the repo and that either looks like a Next server (command `next start`, or the title
// `next-server` Next gives the running server) or listens on a port of the test rig. Its build folder is not part of
// its command line: it is read from the environment of the process or of its nearest ancestor with a readable one, and a
// server in another folder is not counted. When no environment can be read the server counts only if it listens on a
// rig port. Returns the process ids
// (empty when the folder is free).
import { execFileSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { join } from "node:path";

// The ports the rig starts a Next server on (page tests, e2e tests and the coverage runs).
export const RIG_NEXT_PORTS = [4501, 4502];

const NODE_COMMAND = /^(node|next)/;
// A node process started as `next start`, or the title Next gives its running server. A shell whose command line only
// mentions `next start` does not count.
const NEXT_SERVER_COMMAND =
  /^next-server\b|^(\S*\/)?node\s.*\bnext(\.js)?\s+start\b/;

// How far up the parent chain a process's environment is looked for.
const MAX_ANCESTORS = 8;

export const nextServerCommand = (command) => NEXT_SERVER_COMMAND.test(command);

/** Thrown when `ps` or `lsof` is missing or does not answer: the folder cannot be checked, so a run must not go on. */
export class NextHoldersUnavailable extends Error {}

function run(command, args) {
  try {
    return execFileSync(command, args, { encoding: "utf8", timeout: 5000 });
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ETIMEDOUT")
      throw new NextHoldersUnavailable(
        `cannot check for a running Next.js server: \`${command}\` ${error.code === "ENOENT" ? "is not installed" : "did not answer in time"}`
      );
    // lsof exits 1 when nothing matches; ps exits 1 for a process that is gone
    return "";
  }
}

// -F pc: one "p<pid>" line, then one "c<command>" line per process
function parseLsof(output) {
  const found = [];
  let pid = "";
  for (const line of output.split("\n")) {
    if (line.startsWith("p")) pid = line.slice(1);
    else if (line.startsWith("c") && NODE_COMMAND.test(line.slice(1)))
      found.push(pid);
  }
  return found;
}

const defaultProbes = {
  lockHolders: (lock) => parseLsof(run("lsof", ["-F", "pc", lock])),
  // pids of node processes listening on a TCP port
  listeners: (port) =>
    parseLsof(
      run("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-F", "pc"])
    ),
  // pids whose command line looks like a Next server
  serverPids: () =>
    run("ps", ["-axo", "pid=,command="])
      .split("\n")
      .map((line) => line.trim().match(/^(\d+)\s+(.*)$/))
      .filter((m) => m && nextServerCommand(m[2]))
      .map((m) => m[1]),
  cwdOf: (pid) =>
    run("lsof", ["-a", "-p", pid, "-d", "cwd", "-Fn"])
      .split("\n")
      .find((line) => line.startsWith("n"))
      ?.slice(1) ?? "",
  parentOf: (pid) => run("ps", ["-o", "ppid=", "-p", pid]).trim(),
  // the NEXT_DIST_DIR in the process's environment: its value, "" when the environment is readable and does not set
  // it, null when the environment cannot be read (macOS shows none for a process that changed its title)
  distDirOf: (pid) => {
    const text = run("ps", ["eww", "-p", pid]);
    if (!text.includes("PATH=")) return null;
    return text.match(/(?:^|\s)NEXT_DIST_DIR=(\S*)/)?.[1] ?? "";
  },
};

const sameFolder = (a, b) => {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return a === b;
  }
};

const normalize = (dir) => dir.replace(/^\.\//, "").replace(/\/+$/, "");

export function nextHolders(repoRoot, distDir, probes = defaultProbes) {
  const p = { ...defaultProbes, ...probes };
  const holders = new Set();
  for (const lock of [
    join(repoRoot, distDir, "dev", "lock"),
    join(repoRoot, distDir, "lock"),
  ]) {
    if (!existsSync(lock)) continue;
    for (const pid of p.lockHolders(lock)) holders.add(pid);
  }

  const onRigPort = new Set(
    RIG_NEXT_PORTS.flatMap((port) => p.listeners(port))
  );
  const candidates = new Set([...p.serverPids(), ...onRigPort]);
  for (const pid of candidates) {
    if (!sameFolder(p.cwdOf(pid), repoRoot)) continue;
    // The server's own environment is unreadable once it has set its title; the process that started it keeps the
    // variable. With no readable ancestor only a listener on a rig port counts.
    let own = null;
    let at = pid;
    for (let i = 0; own === null && i <= MAX_ANCESTORS; i++) {
      own = p.distDirOf(at);
      at = p.parentOf(at);
      if (!at || Number(at) <= 1) break;
    }
    if (own === null) {
      if (onRigPort.has(pid)) holders.add(pid);
      continue;
    }
    if (normalize(own || ".next") === normalize(distDir)) holders.add(pid);
  }
  return [...holders];
}
