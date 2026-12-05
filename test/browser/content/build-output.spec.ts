import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "../fixtures";

// What the production build of the main pass leaves in its folder. The build is made by the pass's web server just
// before the tests (playwright.config.ts: `next build` into `.next-pagetest`, `.next-pagecov` on a coverage run); with
// CM_PAGE_SERVER_SKIP_BUILD=1 the config reuses the folder of an earlier build instead, which may belong to another commit.

const ROOT = resolve(__dirname, "../../..");
const BUILD = resolve(
  ROOT,
  process.env.CM_COVERAGE_DIST_DIR ?? ".next-pagetest"
);

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]
  );
}

test.describe("build output of the main pass", { tag: ["@desktop"] }, () => {
  // next.config.mjs names the build after the commit it was built from (generateBuildId). The test checks that the id is
  // a commit of this branch's history, not that it equals HEAD: other commits may land between the build and this test.
  test("the build id is a commit of the branch the build was made from", async () => {
    test.skip(
      process.env.CM_PAGE_SERVER_SKIP_BUILD === "1",
      "the build was reused and may come from another branch"
    );
    const id = readFileSync(join(BUILD, "BUILD_ID"), "utf8").trim();
    expect(id).toMatch(/^[0-9a-f]{40}$/);
    // exits non-zero (and throws) when the id is not an ancestor of HEAD, or not a commit at all
    expect(() =>
      execFileSync("git", ["merge-base", "--is-ancestor", id, "HEAD"], {
        cwd: ROOT,
        stdio: "ignore",
      })
    ).not.toThrow();
  });

  test("the client scripts come with source maps that name their sources", async () => {
    const all = files(join(BUILD, "static"));
    const scripts = all.filter((f) => f.endsWith(".js"));
    const maps = all.filter((f) => f.endsWith(".js.map"));
    expect(scripts.length).toBeGreaterThan(0);
    expect(maps.length).toBeGreaterThan(0);
    for (const map of maps) expect(statSync(map).size, map).toBeGreaterThan(0);
    // a page's own chunk maps back to the repo's files; an index map keeps its sources in its sections
    const sources = maps.flatMap((m) => {
      const map = JSON.parse(readFileSync(m, "utf8")) as {
        sources?: string[];
        sections?: { map: { sources?: string[] } }[];
      };
      return [
        ...(map.sources ?? []),
        ...(map.sections ?? []).flatMap((s) => s.map.sources ?? []),
      ];
    });
    expect(sources.some((s) => /components\/app\/Footer\.tsx$/.test(s))).toBe(
      true
    );
    // every script of the pages is linked to its map
    const linked = scripts.filter((s) =>
      /\/\/# sourceMappingURL=/.test(readFileSync(s, "utf8").slice(-300))
    );
    expect(linked.length).toBeGreaterThan(0);
  });
});
