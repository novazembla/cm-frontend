import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  berlinDayNumber,
  berlinHourMinute,
  formatBerlinDay,
  formatBerlinTime,
} from "~/utils/berlinDate";

// The helpers give the Berlin day and time whatever the zone of the browser: one zone west of Berlin and one east.
// The zone is set for this file only and restored after it.

const REAL_TZ = process.env.TZ;
afterAll(() => {
  if (REAL_TZ === undefined) delete process.env.TZ;
  else process.env.TZ = REAL_TZ;
});

const zones = ["America/New_York", "Asia/Tokyo"];

// 4 April 2030, 00:00 in Berlin (summer time, UTC+2)
const BERLIN_MIDNIGHT = "2030-04-03T22:00:00.000Z";
// 4 April 2030, 19:00 in Berlin
const EVENING = "2030-04-04T17:00:00.000Z";

describe.each(zones)("Berlin date helpers, browser in %s", (zone) => {
  beforeAll(() => {
    process.env.TZ = zone;
  });

  it("the browser is in the zone under test", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
  });

  it("formatBerlinDay writes the Berlin day, in both languages", () => {
    expect(formatBerlinDay(BERLIN_MIDNIGHT, "de-DE")).toBe("4.4.2030");
    expect(formatBerlinDay(BERLIN_MIDNIGHT, "en-GB")).toBe("04/04/2030");
    expect(formatBerlinDay(new Date(EVENING), "de-DE")).toBe("4.4.2030");
  });

  it("formatBerlinDay follows the change from winter to summer time", () => {
    // 30 March 2030 is winter time (UTC+1); summer time (UTC+2) begins at 01:00 UTC on 31 March
    expect(formatBerlinDay("2030-03-29T23:00:00.000Z", "de-DE")).toBe(
      "30.3.2030"
    );
    expect(formatBerlinDay("2030-03-30T23:00:00.000Z", "de-DE")).toBe(
      "31.3.2030"
    );
    // the day of the change is 23 hours long: the next Berlin midnight is 22:00 UTC
    expect(formatBerlinDay("2030-03-31T22:00:00.000Z", "de-DE")).toBe(
      "1.4.2030"
    );
  });

  it("formatBerlinTime writes the Berlin time of day, in both languages", () => {
    expect(formatBerlinTime(EVENING, "de-DE")).toBe("19:00");
    expect(formatBerlinTime(EVENING, "en-GB")).toBe("19:00");
    expect(formatBerlinTime(BERLIN_MIDNIGHT, "de-DE")).toBe("00:00");
    // winter time: 18:00 UTC is 19:00
    expect(formatBerlinTime("2030-01-10T18:00:00.000Z", "de-DE")).toBe("19:00");
  });

  it("berlinDayNumber is the Berlin day, so days compare by number", () => {
    expect(berlinDayNumber(BERLIN_MIDNIGHT)).toBe(20300404);
    expect(berlinDayNumber(EVENING)).toBe(20300404);
    // one minute before Berlin midnight is still the day before
    expect(berlinDayNumber("2030-04-03T21:59:00.000Z")).toBe(20300403);
    expect(berlinDayNumber("2030-03-30T23:00:00.000Z")).toBe(20300331);
    expect(berlinDayNumber("2030-03-30T22:59:00.000Z")).toBe(20300330);
  });

  it("berlinHourMinute is the Berlin hour and minute, midnight is hour 0", () => {
    expect(berlinHourMinute(EVENING)).toEqual({ hour: 19, minute: 0 });
    expect(berlinHourMinute(BERLIN_MIDNIGHT)).toEqual({ hour: 0, minute: 0 });
    expect(berlinHourMinute("2030-01-10T22:30:00.000Z")).toEqual({
      hour: 23,
      minute: 30,
    });
  });

  it("a date that cannot be read throws", () => {
    expect(() => formatBerlinDay("no date", "de-DE")).toThrow(RangeError);
    expect(() => formatBerlinTime("no date", "de-DE")).toThrow(RangeError);
    expect(() => berlinDayNumber("no date")).toThrow(RangeError);
    expect(() => berlinHourMinute("no date")).toThrow(RangeError);
  });
});
