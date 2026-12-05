import { existsSync, readFileSync } from "node:fs";
import { claimedLogFile } from "../browser/fixtures/network-guard";

/**
 * The run-level check of the server-side network guard. A test takes the refusals that happened while it ran;
 * every other line of the log (the warm-up in global-setup, the time between tests, after the last test) fails the
 * run here and is named.
 */
export default async function globalTeardown() {
  const file = process.env.CM_NET_GUARD_LOG;
  if (!file || !existsSync(file)) return;
  const lines = (path: string) =>
    readFileSync(path, "utf8").split("\n").filter(Boolean);
  const taken = new Map<string, number>();
  const claimed = claimedLogFile(file);
  if (existsSync(claimed))
    for (const l of lines(claimed)) taken.set(l, (taken.get(l) ?? 0) + 1);
  const problems: string[] = [];
  for (const l of lines(file)) {
    const left = taken.get(l) ?? 0;
    if (left > 0) taken.set(l, left - 1);
    else problems.push(l);
  }
  if (problems.length) {
    throw new Error(
      `requests of the Next.js server that no test took (${problems.length}):\n  ${problems.join("\n  ")}`
    );
  }
}
