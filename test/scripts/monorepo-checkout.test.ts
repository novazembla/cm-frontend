// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { checkMonorepoCheckout } from "../../scripts/test/monorepo-checkout.mjs";

// The shared check of the monorepo checkout (record-world.mjs, run-e2e.mjs, run-build.mjs), run against a real
// throwaway git repository: clean tree, HEAD = the local `staging` branch unless --allow-commit names the commit.

let dir = "";
let stagingCommit = "";
let otherCommit = "";

function git(...args: string[]) {
  const run = spawnSync(
    "git",
    [
      "-C",
      dir,
      "-c",
      "user.name=test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { encoding: "utf8" }
  );
  if (run.status !== 0) throw new Error(run.stderr);
  return run.stdout.trim();
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "monorepo-checkout-"));
  git("init", "-q", "-b", "staging");
  writeFileSync(join(dir, "package.json"), "{}\n");
  git("add", "package.json");
  git("commit", "-q", "-m", "first");
  stagingCommit = git("rev-parse", "HEAD");
  git("checkout", "-q", "--detach");
  writeFileSync(join(dir, "other.txt"), "other\n");
  git("add", "other.txt");
  git("commit", "-q", "-m", "second");
  otherCommit = git("rev-parse", "HEAD");
  vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterAll(() => {
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe("monorepo checkout check", () => {
  it("accepts a clean checkout at the commit of staging", () => {
    git("checkout", "-q", "--detach", stagingCommit);
    expect(checkMonorepoCheckout(dir, undefined)).toBe(stagingCommit);
  });

  it("refuses a checkout with uncommitted changes", () => {
    git("checkout", "-q", "--detach", stagingCommit);
    writeFileSync(join(dir, "package.json"), '{"changed":true}\n');
    try {
      expect(() => checkMonorepoCheckout(dir, undefined)).toThrow(
        /uncommitted changes/
      );
      // --allow-commit does not excuse a dirty tree
      expect(() => checkMonorepoCheckout(dir, stagingCommit)).toThrow(
        /uncommitted changes/
      );
    } finally {
      git("checkout", "--", "package.json");
    }
  });

  it("refuses an untracked file and names it", () => {
    git("checkout", "-q", "--detach", stagingCommit);
    const file = join(dir, "stray-file.txt");
    writeFileSync(file, "x\n");
    try {
      expect(() => checkMonorepoCheckout(dir, undefined)).toThrow(
        /uncommitted changes or untracked files[\s\S]*stray-file\.txt[\s\S]*git stash -u/
      );
    } finally {
      rmSync(file);
    }
  });

  it("refuses a HEAD that is not the commit of staging", () => {
    git("checkout", "-q", "--detach", otherCommit);
    expect(() => checkMonorepoCheckout(dir, undefined)).toThrow(
      /not the commit of staging.*--allow-commit/
    );
  });

  it("accepts another HEAD only when it is the commit passed with --allow-commit", () => {
    git("checkout", "-q", "--detach", otherCommit);
    expect(checkMonorepoCheckout(dir, otherCommit)).toBe(otherCommit);
    expect(() => checkMonorepoCheckout(dir, stagingCommit)).toThrow(
      /not the commit of staging/
    );
  });
});
