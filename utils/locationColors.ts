import type { ParsedSettings } from "~/provider/SettingsContext";
import type { TermRef } from "~/types/api";

export const getLocationColors = (
  location: { primaryTerms?: TermRef[]; terms?: TermRef[] } | null | undefined,
  settings: ParsedSettings | null
) => {
  let color = "#660D36";
  let colorDark = color;

  const term =
    (location?.primaryTerms?.length ?? 0) > 0
      ? location?.primaryTerms?.[0]
      : (location?.terms?.length ?? 0) > 0
        ? location?.terms?.[0]
        : undefined;

  if (term && settings?.terms && String(term.id) in settings.terms) {
    const settingsTerm = settings.terms[term.id];
    color = settingsTerm?.color ? settingsTerm.color : color;
    colorDark = settingsTerm?.colorDark ? settingsTerm.colorDark : colorDark;
  }

  return { color, colorDark };
};
