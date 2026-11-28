// @vitest-environment node
import { describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  PLAYWRIGHT_FILE,
  classifyFailure,
  errorHead,
  readReport,
} from "../../scripts/test/check-bugs.mjs";

const expectError = [
  "Error: expect(locator).toHaveText(expected) failed",
  'Expected string: "Beispiel"',
  'Received string: "404"',
].join("\n");

describe("check-bugs failure classification", () => {
  it("counts a failed expect as an assertion", () => {
    expect(classifyFailure(expectError)).toBe("assertion");
  });

  it("does not count a failed expect followed by a network guard teardown error as an assertion", () => {
    const joined = `${expectError}\nError: network guard: blocked requests outside 127.0.0.1: http://example.invalid/x`;
    expect(classifyFailure(joined)).toBe("unknown");
  });

  it("does not count a failed expect followed by unmatched mock requests as an assertion", () => {
    const joined = `${expectError}\nError: mock-api: unmatched requests: POST /graphql [events]`;
    expect(classifyFailure(joined)).toBe("unknown");
  });

  it("does not count a server-side guard hit as an assertion", () => {
    expect(
      classifyFailure(`${expectError}\nnetwork guard (server): 192.0.2.1:80`)
    ).toBe("unknown");
  });
});

describe("check-bugs runner of a test file", () => {
  it("treats test/browser, test/e2e and *.spec.ts as Playwright", () => {
    expect(PLAYWRIGHT_FILE.test("test/browser/smoke/x.spec.ts")).toBe(true);
    expect(PLAYWRIGHT_FILE.test("test/e2e/flow.ts")).toBe(true);
    expect(PLAYWRIGHT_FILE.test("test/events/list.spec.ts")).toBe(true);
    expect(PLAYWRIGHT_FILE.test("test/events/list.test.ts")).toBe(false);
    expect(PLAYWRIGHT_FILE.test("test/mock-api/keys.test.ts")).toBe(false);
  });
});

// Messages shaped like the ones of a real Playwright JSON report: head, call log, code snippet, stack.
const snippet = (line: string) =>
  [
    "",
    '   8 |   test("[BUG] FE-1 x", async ({ page }) => {',
    `>  9 |     ${line}`,
    "     |     ^",
    '  10 |     await expect(page.getByRole("heading")).toHaveText("x");',
    "    at /repo/test/browser/smoke/x.spec.ts:9:11",
  ].join("\n");

const crashNearExpect = `Error: page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:4599/\nCall log:\n  - navigating to "http://127.0.0.1:4599/", waiting until "load"\n\n${snippet('await page.goto("http://127.0.0.1:4599/");')}`;
const plainErrorAboveExpect = `Error: boom\n${snippet('throw new Error("boom");')}`;
const realExpect = [
  "Error: \u001b[2mexpect(\u001b[22m\u001b[31mlocator\u001b[39m\u001b[2m).\u001b[22mtoHaveText\u001b[2m(\u001b[22m\u001b[32mexpected\u001b[39m\u001b[2m)\u001b[22m failed",
  "",
  "Locator:  getByRole('heading')",
  'Expected: "x"',
  'Received: "y"',
  "Timeout:  1000ms",
  snippet('await expect(page.getByRole("heading")).toHaveText("x");'),
].join("\n");

const report = (messages: Record<string, string[]>) => {
  const dir = mkdtempSync(join(tmpdir(), "check-bugs-test-"));
  const file = join(dir, "playwright.json");
  writeFileSync(
    file,
    JSON.stringify({
      config: { rootDir: "/repo/test/browser" },
      suites: [
        {
          title: "smoke/x.spec.ts",
          file: "smoke/x.spec.ts",
          specs: Object.entries(messages).map(([title, errors]) => ({
            title,
            file: "smoke/x.spec.ts",
            tests: [
              {
                projectName: "desktop",
                status: "unexpected",
                results: [
                  {
                    status: "failed",
                    errors: errors.map((message) => ({ message })),
                  },
                ],
              },
            ],
          })),
        },
      ],
    })
  );
  return Object.fromEntries(readReport(file).map((t) => [t.title, t]));
};

describe("check-bugs reading of Playwright errors", () => {
  it("keeps the error's own message and drops the snippet and the stack", () => {
    const head = errorHead(realExpect);
    expect(head).toContain('Received: "y"');
    expect(head).not.toContain("test(");
    expect(head).not.toContain("x.spec.ts");
  });

  it("classifies a real expect failure as an assertion", () => {
    const rows = report({ real: [realExpect] });
    expect(classifyFailure(rows.real.message)).toBe("assertion");
  });

  it("does not count a crash that has an expect in its code snippet as an assertion", () => {
    const rows = report({
      goto: [crashNearExpect],
      plain: [plainErrorAboveExpect],
    });
    expect(classifyFailure(rows.goto.message)).not.toBe("assertion");
    expect(classifyFailure(rows.plain.message)).not.toBe("assertion");
  });

  it("keeps the guard rule first when the guard error follows an expect failure", () => {
    const guard =
      "Error: network guard: blocked requests outside 127.0.0.1: http://example.invalid/x\n\n   at fixtures/index.ts:50";
    const rows = report({ both: [realExpect, guard] });
    expect(classifyFailure(rows.both.message)).toBe("unknown");
  });
});
