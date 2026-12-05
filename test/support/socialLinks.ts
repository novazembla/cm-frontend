import { isRecord } from "~/utils/apiJson";

/** Every text value of a `socialMedia` JSON, including the keys the page does not draw (such as a stored twitter link). */
export const socialLinks = (value: unknown): Record<string, string> =>
  isRecord(value)
    ? Object.fromEntries(
        Object.entries(value).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string"
        )
      )
    : {};
