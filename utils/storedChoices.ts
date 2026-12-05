import Cookies from "js-cookie";

// The visitor's choices kept in the browser's local storage: the tracking consent and the language. Nothing of it goes
// to the server. Storage can be missing or blocked (private modes, settings): then a choice is not kept and nothing
// fails.

export const CONSENT_KEY = "cm-allow-tracking";
export const LANGUAGE_KEY = "cm-language";

export type TrackingChoice = "yes" | "no";

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // the storage is not there: the choice lasts for this page only
  }
};

const writeConsent = (choice: TrackingChoice, expires: number) =>
  write(
    CONSENT_KEY,
    JSON.stringify({ choice, expires: new Date(expires).toISOString() })
  );

/** Stores the tracking choice for a year. */
export function storeTrackingChoice(choice: TrackingChoice) {
  writeConsent(choice, Date.now() + YEAR_MS);
}

/**
 * The stored tracking choice, or null when there is none, it has expired or cannot be read. A choice from the time it
 * was kept in a cookie is moved to the storage once (for a year from the move) and the cookie is removed.
 */
export function readTrackingChoice(): TrackingChoice | null {
  const legacy = Cookies.get(CONSENT_KEY);
  if (legacy !== undefined) {
    Cookies.remove(CONSENT_KEY);
    if ((legacy === "yes" || legacy === "no") && read(CONSENT_KEY) === null)
      storeTrackingChoice(legacy);
  }
  const raw = read(CONSENT_KEY);
  if (!raw) return null;
  try {
    const entry = JSON.parse(raw);
    const expires = Date.parse(entry?.expires);
    if (
      (entry?.choice === "yes" || entry?.choice === "no") &&
      expires > Date.now()
    )
      return entry.choice;
  } catch {
    // an entry that cannot be read is no choice
  }
  return null;
}

/** Stores the language the visitor picked with the language switch. */
export function storeLanguageChoice(language: string) {
  write(LANGUAGE_KEY, language);
}

/** The stored language when it is one of `languages`, else null. */
export function readLanguageChoice(languages: readonly string[]) {
  const language = read(LANGUAGE_KEY);
  return language && languages.includes(language) ? language : null;
}
