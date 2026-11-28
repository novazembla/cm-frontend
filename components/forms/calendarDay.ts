import { parseDate, type DateValue } from "@chakra-ui/react";

// Calendar days and JS dates, both ways. A day is always the local one: its year, month and day fields are read and
// built in the visitor's zone, never through an instant or a step of 24 hours, so a clock change cannot shift a day.

/** The local calendar day of a JS date (its local year, month and day; the time is dropped). */
export const toCalendarDay = (date: Date): DateValue => parseDate(date);

/** Local midnight of a calendar day. */
export const toLocalMidnight = (day: DateValue): Date =>
  new Date(day.year, day.month - 1, day.day);

/** `time`'s wall-clock hours and minutes on `day`'s date (keeps 10:00 across a clock change). */
export const withDayOf = (time: Date, day: Date): Date =>
  new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    time.getHours(),
    time.getMinutes()
  );

/** The next calendar day with the same wall-clock time (a day is 23 or 25 hours long when the clocks change). */
export const nextCalendarDay = (date: Date): Date =>
  new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 1,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    date.getMilliseconds()
  );

/** The date field's text: German 28.3.2030, English (British) 28/03/2030. */
export const formatDayForField = (date: Date, language: string): string =>
  date.toLocaleDateString(language === "en" ? "en-GB" : "de");

/** The zone the browser runs in; the picker's own default is UTC, which would get "today" wrong around midnight. */
export const localTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;
