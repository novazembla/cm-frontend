// Who has a Next.js process of this repo running in a build folder? `next dev` keeps <distDir>/dev/lock open for as long
// as it runs, and `next build` keeps <distDir>/lock open; both files are removed when the process ends, so a lock file
// nobody holds is a leftover and does not count. Only node processes count: a file-sync client may hold the lock file
// open for a moment too. Returns the process ids (empty when the folder is free).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

export function nextHolders(repoRoot, distDir) {
  const holders = new Set();
  for (const lock of [
    join(repoRoot, distDir, "dev", "lock"),
    join(repoRoot, distDir, "lock"),
  ]) {
    if (!existsSync(lock)) continue;
    try {
      // -F pc: one "p<pid>" line, then one "c<command>" line per process
      let pid = "";
      for (const line of execFileSync("lsof", ["-F", "pc", lock], {
        encoding: "utf8",
      }).split("\n")) {
        if (line.startsWith("p")) pid = line.slice(1);
        else if (line.startsWith("c") && /^(node|next)/.test(line.slice(1)))
          holders.add(pid);
      }
    } catch {
      // lsof exits 1 when nothing holds the file open
    }
  }
  return [...holders];
}
