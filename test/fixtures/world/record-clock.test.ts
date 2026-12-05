// @vitest-environment node
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const preload = resolve(
  __dirname,
  "../../../scripts/test/record-clock-preload.cjs"
);
const PIN = "2030-03-28T10:37:00+01:00";
const env = (extra: Record<string, string> = {}) =>
  ({
    PATH: process.env.PATH ?? "",
    NODE_ENV: "test",
    TZ: "Europe/Berlin",
    ...extra,
  }) as unknown as NodeJS.ProcessEnv;

describe("record-clock-preload (the recording API's clock)", () => {
  it("starts new Date() and Date.now() at the pin and lets both run on", () => {
    const script = `
      require(${JSON.stringify(preload)});
      const first = new Date();
      const t0 = Date.now();
      const spin = Date.now() + 40; while (Date.now() < spin) {}
      const later = new Date();
      process.stdout.write(JSON.stringify({
        iso: first.toISOString(),
        nowAtStart: t0,
        ticked: Date.now() - t0,
        laterMinusFirst: later.getTime() - first.getTime(),
        instanceOf: first instanceof Date,
        explicit: new Date(2020, 0, 2).getFullYear(),
        utc: Date.UTC(2030, 2, 28),
        parsed: Date.parse("2030-03-28T10:37:00+01:00"),
        day: first.toDateString(),
      }));
    `;
    const run = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      env: env({ CM_CLOCK_PIN: PIN }),
    });
    expect(run.status).toBe(0);
    const seen = JSON.parse(run.stdout);
    const pin = Date.parse(PIN);
    // the process starts a few ms after the preload read the real clock, so the first reading is just after the pin
    expect(seen.nowAtStart - pin).toBeGreaterThanOrEqual(0);
    expect(seen.nowAtStart - pin).toBeLessThan(5000);
    expect(seen.ticked).toBeGreaterThanOrEqual(40);
    expect(seen.laterMinusFirst).toBeGreaterThanOrEqual(40); // new Date() runs on, unlike the page tests' preload
    expect(seen.instanceOf).toBe(true);
    expect(seen.explicit).toBe(2020);
    expect(seen.utc).toBe(Date.UTC(2030, 2, 28));
    expect(seen.parsed).toBe(pin);
    expect(seen.day).toBe("Thu Mar 28 2030");
  });

  it("is shared with child processes through CM_CLOCK_REAL_START, so they agree on one timeline", () => {
    const child = `process.stdout.write(String(Date.now()))`;
    const script = `
      require(${JSON.stringify(preload)});
      const { spawnSync } = require("node:child_process");
      const spin = Date.now() + 300; while (Date.now() < spin) {}
      const parent = Date.now();
      const run = spawnSync(process.execPath, ["-e", ${JSON.stringify(child)}], {
        encoding: "utf8",
        env: { ...process.env, NODE_OPTIONS: "--require=${preload}" },
      });
      process.stdout.write(JSON.stringify({ parent, child: Number(run.stdout), status: run.status }));
    `;
    const run = spawnSync(process.execPath, ["-e", script], {
      encoding: "utf8",
      env: env({ CM_CLOCK_PIN: PIN }),
    });
    expect(run.status).toBe(0);
    const seen = JSON.parse(run.stdout);
    expect(seen.status).toBe(0);
    // the child started after the parent's 300 ms spin, on the same timeline (a fresh offset would put it near the pin)
    expect(seen.child).toBeGreaterThanOrEqual(seen.parent);
    expect(seen.child - seen.parent).toBeLessThan(5000);
  });

  it("refuses to load without a pin, or with a pin that is not a date", () => {
    const missing = spawnSync(
      process.execPath,
      ["-e", `require(${JSON.stringify(preload)})`],
      { encoding: "utf8", env: env() }
    );
    expect(missing.status).not.toBe(0);
    expect(missing.stderr).toContain("CM_CLOCK_PIN is not set");

    const bad = spawnSync(
      process.execPath,
      ["-e", `require(${JSON.stringify(preload)})`],
      { encoding: "utf8", env: env({ CM_CLOCK_PIN: "soon" }) }
    );
    expect(bad.status).not.toBe(0);
    expect(bad.stderr).toContain("is not a date");
  });
});
