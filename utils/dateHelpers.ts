import { i18n } from "next-i18next/pages";

export const isValidDate = (d: unknown): d is Date => {
  if (Object.prototype.toString.call(d) === "[object Date]") {
    return !Number.isNaN((d as Date).getTime());
  }
  return false;
};

export const parseDateToTime = (t: unknown, fallback: string) => {
  try {
    return isValidDate(t)
      ? t.toLocaleTimeString(i18n?.language ?? "de", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
        })
      : fallback;
  } catch (err) {
    // An unreadable time falls back to the given text.
  }

  return fallback;
};
