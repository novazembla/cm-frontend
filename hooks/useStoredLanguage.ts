import { useEffect } from "react";
import { useRouter } from "next/router";
import { readLanguageChoice } from "~/utils/storedChoices";

/** Whether the browser reached this page through a redirect of the site (the server's language detection at `/`). */
const cameByRedirect = () => {
  try {
    const [entry] = performance.getEntriesByType("navigation") as
      | PerformanceNavigationTiming[]
      | [];
    return (entry?.redirectCount ?? 0) > 0;
  } catch {
    return false;
  }
};

/**
 * When the site is opened on the home page, it follows the language the visitor picked earlier with the language switch.
 * The server decides the language of `/` by the browser's language before any script runs, so the home page changes
 * its language after loading: the default language's home always, the other language's home only when the server
 * redirected there (a link that names that language directly is kept). Runs once per page load, before any navigation.
 */
export function useStoredLanguage() {
  const router = useRouter();
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the page the browser loaded counts, not later navigations
  useEffect(() => {
    if (router.pathname !== "/" || !router.locales) return;
    const language = readLanguageChoice(router.locales);
    if (!language || language === router.locale) return;
    if (router.locale !== router.defaultLocale && !cameByRedirect()) return;
    void router.replace(router.asPath, undefined, { locale: language });
  }, []);
}
