import de from "../../public/locales/de/common.json";
import en from "../../public/locales/en/common.json";

const files: Record<string, any> = { de, en };

/** The text of a translation key (dotted path into the locale file), so tests name a label by its key. */
export function tr(
  locale: "de" | "en",
  key: string,
  vars: Record<string, string | number> = {}
): string {
  let value: any = files[locale];
  for (const part of key.split(".")) value = value?.[part];
  if (typeof value !== "string")
    throw new Error(`no ${locale} translation for ${key}`);
  return value.replace(/\{\{(\w+)\}\}/g, (_m, name) => String(vars[name]));
}
