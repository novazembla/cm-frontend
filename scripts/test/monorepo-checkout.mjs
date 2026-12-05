/**
 * The rule for the monorepo checkout that the scripts of the test rig read from or start the API from (record-world.mjs,
 * run-e2e.mjs, run-build.mjs): a clean tree whose HEAD is the commit of the local `staging` branch, or the commit passed
 * with --allow-commit. The main checkout and a linked worktree are both fine.
 */
import { spawnSync } from "node:child_process";

function git(dir, ...args) {
  const run = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  if (run.status !== 0)
    throw new Error(
      `git ${args.join(" ")} failed in ${dir}: ${run.stderr.trim()}`
    );
  return run.stdout.trim();
}

/**
 * Pure: the git answers come in as arguments.
 * @param {{ dir: string, dirty: boolean | string, head: string, staging: string, allowCommit?: string }} state
 */
export function assertRecordableCheckout({
  dir,
  dirty,
  head,
  staging,
  allowCommit,
}) {
  if (dirty) {
    // `dirty` is the output of `git status --porcelain`; a plain true carries no lines
    const lines = typeof dirty === "string" ? dirty.split("\n") : [];
    const shown = lines.slice(0, 10).map((l) => `\n  ${l}`);
    if (lines.length > 10) shown.push("\n  …");
    throw new Error(
      `${dir} has uncommitted changes or untracked files:${shown.join("")}\nUse a clean checkout or worktree (--monorepo or CM_MONOREPO_DIR), or run \`git stash -u\` there.`
    );
  }
  if (head !== staging && head !== allowCommit) {
    throw new Error(
      "the checkout's HEAD is not the commit of staging; check out staging (detached) there, or pass --allow-commit <sha>"
    );
  }
}

/**
 * Reads the state of the checkout, prints HEAD and staging, and refuses a state the rule does not allow.
 * Returns the commit of HEAD. Throws an Error with a plain message.
 * @param {string} dir
 * @param {string | undefined} allowCommit
 */
export function checkMonorepoCheckout(dir, allowCommit) {
  const dirty = git(dir, "status", "--porcelain");
  const head = git(dir, "rev-parse", "HEAD");
  const staging = git(dir, "rev-parse", "staging");
  console.log(`monorepo ${dir}\n  HEAD    ${head}\n  staging ${staging}`);
  assertRecordableCheckout({ dir, dirty, head, staging, allowCommit });
  return head;
}
