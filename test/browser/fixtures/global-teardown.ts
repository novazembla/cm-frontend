import { existsSync, readFileSync } from "node:fs";
import { claimedLogFile } from "./network-guard";
import { MOCK_ORIGIN } from "./ports";

type Row = {
  seq: number;
  method: string;
  path: string;
  key: string;
  testId: string | null;
  afterTest: string | null;
};

/**
 * The run-level check. Requests of the Next.js server carry no test id, so a parallel test cannot take them as
 * its own. The mock lists the unmatched ones nobody took, and the server-side network guard logs its refusals;
 * both fail the run here and name the request. Serial tests take what they caused, so it is not listed twice.
 */
export default async function globalTeardown() {
  const problems: string[] = [];

  const res = await fetch(`${MOCK_ORIGIN}/__run-unmatched`);
  if (!res.ok)
    throw new Error(
      `global teardown: GET /__run-unmatched answered ${res.status}`
    );
  const rows = (await res.json()) as Row[];
  for (const r of rows) {
    const from = r.testId ? `a finished test (${r.testId})` : "the server";
    problems.push(
      `mock-api: unmatched request from ${from}: ${r.method} ${r.path} [${r.key}] (#${r.seq}, last test begun before it: ${r.afterTest ?? "none"})`
    );
  }

  const file = process.env.CM_NET_GUARD_LOG;
  if (file && existsSync(file)) {
    const taken = new Map<string, number>();
    const claimed = claimedLogFile(file);
    const lines = (path: string) =>
      readFileSync(path, "utf8").split("\n").filter(Boolean);
    if (existsSync(claimed))
      for (const l of lines(claimed)) taken.set(l, (taken.get(l) ?? 0) + 1);
    for (const l of lines(file)) {
      const left = taken.get(l) ?? 0;
      if (left > 0) taken.set(l, left - 1);
      else problems.push(l);
    }
  }

  if (problems.length) {
    throw new Error(
      `requests of the Next.js server that no test took (${problems.length}):\n  ${problems.join("\n  ")}`
    );
  }
}
