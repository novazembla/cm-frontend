import { describe, expect, it } from "vitest";
import {
  formatDayForField,
  localTimeZone,
  nextCalendarDay,
  toCalendarDay,
  toLocalMidnight,
  withDayOf,
} from "~/components/forms/calendarDay";

// The helper between JS dates and the picker's calendar days. Every case sits on the clock changes of Europe/Berlin
// (Sunday 31 March and Sunday 27 October 2030).

const ymd = (day: { year: number; month: number; day: number }) => [
  day.year,
  day.month,
  day.day,
];

describe("calendar days", () => {
  it("the tests run in Europe/Berlin", () => {
    expect(localTimeZone()).toBe("Europe/Berlin");
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
      "Europe/Berlin"
    );
  });

  it.each([
    ["2030-03-31", "2030-03-30T23:00:00.000Z"],
    ["2030-04-01", "2030-03-31T22:00:00.000Z"],
    ["2030-10-27", "2030-10-26T22:00:00.000Z"],
    ["2030-10-28", "2030-10-27T23:00:00.000Z"],
  ])("the day %s starts at its local midnight, %s", (iso, instant) => {
    const [y, m, d] = iso.split("-").map(Number);
    expect(
      toLocalMidnight(toCalendarDay(new Date(y, m - 1, d, 12))).toISOString()
    ).toBe(instant);
  });

  it("a date belongs to its local day, not to the UTC day", () => {
    expect(ymd(toCalendarDay(new Date(2030, 2, 31, 0, 30)))).toEqual([
      2030, 3, 31,
    ]);
    expect(ymd(toCalendarDay(new Date(2030, 2, 30, 23, 59)))).toEqual([
      2030, 3, 30,
    ]);
  });

  it("every day of 2030 and of 29 February 2032 comes back as itself, at midnight", () => {
    const days: Date[] = [];
    for (
      let d = new Date(2030, 0, 1, 15);
      d.getFullYear() === 2030;
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 15)
    )
      days.push(d);
    days.push(new Date(2032, 1, 29, 15));
    expect(days).toHaveLength(366);
    for (const date of days) {
      const back = toLocalMidnight(toCalendarDay(date));
      expect([back.getFullYear(), back.getMonth(), back.getDate()]).toEqual([
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
      ]);
      expect(back.getHours()).toBe(0);
    }
  });

  it("a time moves to another day with its wall-clock time, across a clock change", () => {
    expect(
      withDayOf(
        new Date(2030, 2, 30, 10, 0),
        new Date(2030, 2, 31)
      ).toISOString()
    ).toBe("2030-03-31T08:00:00.000Z");
    expect(
      withDayOf(
        new Date(2030, 2, 30, 10, 0),
        new Date(2030, 9, 27)
      ).toISOString()
    ).toBe("2030-10-27T09:00:00.000Z");
  });

  it("the next day keeps the wall-clock time across both clock changes", () => {
    expect(nextCalendarDay(new Date(2030, 2, 30, 10, 0)).toISOString()).toBe(
      "2030-03-31T08:00:00.000Z"
    );
    expect(nextCalendarDay(new Date(2030, 9, 26, 18, 0)).toISOString()).toBe(
      "2030-10-27T17:00:00.000Z"
    );
    expect(nextCalendarDay(new Date(2030, 11, 31, 10, 0)).toISOString()).toBe(
      "2031-01-01T09:00:00.000Z"
    );
  });

  it("the field text is German or British, never the American order", () => {
    const day = new Date(2030, 2, 28);
    expect(formatDayForField(day, "de")).toBe("28.3.2030");
    expect(formatDayForField(day, "en")).toBe("28/03/2030");
  });
});
