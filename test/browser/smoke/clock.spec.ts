import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { PINNED_NOW, expect, test } from "../fixtures";

const preload = resolve(__dirname, "../clock-preload.cjs");

const HYDRATION = /hydrat|did not match|Text content does not match/i;

// The Berlin midnight `days` calendar days after the pinned day (either offset of Berlin, whichever is midnight there).
const berlinMidnightAfter = (days: number) => {
  const [y, m, d] = PINNED_NOW.slice(0, 10).split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const at = ["+01:00", "+02:00"]
    .map((offset) => new Date(`${day}T00:00:00${offset}`))
    .find((date) => hour.format(date) === "00");
  if (!at) throw new Error(`no Berlin midnight on ${day}`);
  return at;
};

test.use({ scenario: "smoke" });

test.describe("pinned clock", { tag: ["@mobile", "@desktop"] }, () => {
  test("server and browser render the pinned day without a hydration warning", async ({
    page,
    pageConsole,
  }) => {
    await page.goto("/veranstaltung/smoke-event");

    // rendered in the browser (the server HTML holds the data only): the range of the two event dates, the day before and the day after the pin
    await expect(
      page.getByRole("heading", { level: 1, name: "Smoke-Veranstaltung" })
    ).toBeVisible();
    await expect(page.getByText(/27\.3\.2030 bis 29\.3\.2030/i)).toBeVisible();
    // only the date after the pin is upcoming
    await expect(page.getByText("29.3.2030 18:00")).toBeVisible();
    await expect(page.getByText("27.3.2030 18:00")).toHaveCount(0);

    // the browser clock stands on the pinned day and runs on
    expect(await page.evaluate(() => new Date().toDateString())).toBe(
      "Thu Mar 28 2030"
    );
    expect(
      pageConsole.messages().filter((m) => HYDRATION.test(m.text))
    ).toEqual([]);
  });

  test("the server clock preload pins new Date() and lets Date.now() tick on from the pin", () => {
    // The event page renders its content in the browser only (the server HTML holds the shell and
    // the data in __NEXT_DATA__), so the server clock cannot be read from the page; the preload is run in a child process.
    const script = `
      require(${JSON.stringify(preload)});
      const first = new Date();
      const t0 = Date.now();
      const spin = Date.now() + 30; while (Date.now() < spin) {}
      process.stdout.write(JSON.stringify({
        iso: first.toISOString(),
        ticked: Date.now() - t0,
        later: new Date().toISOString(),
        instanceOf: first instanceof Date,
        utc: Date.UTC(2030, 2, 28),
        parsed: Date.parse("2030-03-28T10:37:00+01:00"),
        day: first.toDateString(),
      }));
    `;
    const run = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      env: {
        PATH: process.env.PATH ?? "",
        NODE_ENV: "test",
        TZ: "Europe/Berlin",
        CM_CLOCK_PIN: PINNED_NOW,
      },
    });
    expect(run.status).toBe(0);
    const seen = JSON.parse(run.stdout);
    expect(seen.iso).toBe(new Date(PINNED_NOW).toISOString());
    expect(seen.later).toBe(seen.iso); // new Date() stays on the pin
    expect(seen.ticked).toBeGreaterThanOrEqual(30); // Date.now() runs on
    expect(seen.instanceOf).toBe(true);
    expect(seen.utc).toBe(Date.UTC(2030, 2, 28));
    expect(seen.parsed).toBe(Date.parse(PINNED_NOW));
    expect(seen.day).toBe("Thu Mar 28 2030");

    const missing = spawnSync(
      process.execPath,
      ["-e", `require(${JSON.stringify(preload)})`],
      {
        encoding: "utf8",
        env: { PATH: process.env.PATH ?? "", NODE_ENV: "test" },
      }
    );
    expect(missing.status).not.toBe(0);
    expect(missing.stderr).toContain("CM_CLOCK_PIN is not set");
  });

  test("the browser's events request uses the pinned day", async ({
    page,
    mock,
  }) => {
    await page.goto("/veranstaltungen");

    const row = await mock.waitForRequest(
      "events",
      (r) => r.side === "browser"
    );
    // eventLookAheadDays: the Berlin midnight 100 calendar days after the pinned day
    const expected = berlinMidnightAfter(100).toISOString();
    expect(row.variables?.where?.dates?.some?.date?.lt).toBe(expected);
  });
});
