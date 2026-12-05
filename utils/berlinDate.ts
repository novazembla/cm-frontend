// Every date and time of an event is Berlin time, whatever the zone of the visitor's browser.
// A value that cannot be read as a date throws a RangeError, as the formatters do.

const ZONE = "Europe/Berlin";

const asDate = (value: string | number | Date): Date => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new RangeError("unreadable date");
  return date;
};

/** The Berlin day of a date, as the browser's default text of a day ("4.4.2030", "04/04/2030"). */
export const formatBerlinDay = (
  value: string | number | Date,
  locale: string
): string =>
  new Intl.DateTimeFormat(locale, { timeZone: ZONE }).format(asDate(value));

/** The Berlin time of day of a date ("19:00"). */
export const formatBerlinTime = (
  value: string | number | Date,
  locale: string
): string =>
  new Intl.DateTimeFormat(locale, {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(asDate(value));

const dayParts = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const berlinParts = (value: string | number | Date) => {
  const parts: Record<string, number> = {};
  for (const part of dayParts.formatToParts(asDate(value))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return parts;
};

/** The Berlin day as a number that sorts and compares by day (20300404). */
export const berlinDayNumber = (value: string | number | Date): number => {
  const { year, month, day } = berlinParts(value);
  return year * 10000 + month * 100 + day;
};

/** The Berlin hour (0 to 23) and minute of a date. */
export const berlinHourMinute = (
  value: string | number | Date
): { hour: number; minute: number } => {
  const { hour, minute } = berlinParts(value);
  return { hour, minute };
};
