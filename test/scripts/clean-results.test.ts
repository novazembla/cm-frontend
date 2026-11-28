// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { roundFolders } from "../../scripts/test/clean-results.mjs";

const SCRIPT = resolve(__dirname, "../../scripts/test/clean-results.mjs");

let root: string;

function folder(path: string) {
  mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, path, "report.json"), "{}");
}

function run(...args: string[]) {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], {
    env: { ...process.env, CLEAN_RESULTS_ROOT: root },
    encoding: "utf8",
  });
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

const has = (path: string) => existsSync(join(root, path));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "clean-results-"));
  folder("test-results/next");
  folder("test-results/next-wp1");
  folder("test-results/next-deps-wp1");
  folder("test-results/nextish-wp1");
  folder("test-results/local");
  writeFileSync(join(root, "test-results/notes.txt"), "kept");
  folder(".next");
  folder(".next-pagetest");
  folder(".next-pagecov");
  folder(".next-e2e");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("clean-results: which folders belong to a round", () => {
  it("takes the round's own name and every name that continues it with a hyphen", () => {
    expect(
      roundFolders(["next", "next-wp1", "nextish-wp1", "local"], ["next"])
    ).toEqual(["next", "next-wp1"]);
  });

  it("leaves out the folders of an excluded prefix", () => {
    expect(
      roundFolders(["next-wp1", "next-deps-wp1"], ["next"], ["next-deps"])
    ).toEqual(["next-wp1"]);
  });
});

describe("clean-results: the command", () => {
  it("only lists the round's folders without --yes", () => {
    const { status, out } = run("next");
    expect(status).toBe(0);
    expect(out).toContain("test-results/next-wp1");
    expect(out).toContain("dry run");
    expect(has("test-results/next-wp1")).toBe(true);
  });

  it("deletes the round's folders with --yes and nothing else", () => {
    const { status } = run("next", "--except", "next-deps", "--yes");
    expect(status).toBe(0);
    expect(has("test-results/next")).toBe(false);
    expect(has("test-results/next-wp1")).toBe(false);
    expect(has("test-results/next-deps-wp1")).toBe(true);
    expect(has("test-results/nextish-wp1")).toBe(true);
    expect(has("test-results/local")).toBe(true);
    expect(has("test-results/notes.txt")).toBe(true);
    expect(has(".next-pagetest")).toBe(true);
  });

  it("deletes the test builds only with --builds, and never the site's own build", () => {
    const { status } = run("--builds", "--yes");
    expect(status).toBe(0);
    expect(has(".next-pagetest")).toBe(false);
    expect(has(".next-pagecov")).toBe(false);
    expect(has(".next-e2e")).toBe(false);
    expect(has(".next")).toBe(true);
    expect(has("test-results/next-wp1")).toBe(true);
  });

  it("refuses to run without a round name or --builds", () => {
    const { status, out } = run("--yes");
    expect(status).toBe(2);
    expect(out).toContain("usage:");
    expect(has("test-results/next")).toBe(true);
  });

  it("refuses a name that is a path", () => {
    const { status } = run("../next", "--yes");
    expect(status).toBe(2);
    expect(has("test-results/next")).toBe(true);
  });

  it("says so when there is nothing to clean", () => {
    const { status, out } = run("chakra");
    expect(status).toBe(0);
    expect(out).toContain("nothing to clean");
  });
});
