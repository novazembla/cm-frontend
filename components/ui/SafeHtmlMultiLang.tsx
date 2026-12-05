import type { TextValue } from "~/types/api";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { isEmptyHtml } from "~/utils/htmlHelpers";
import { escapeHtml } from "~/utils/sanitizeHtml";
import { SafeHtml } from "./SafeHtml";

/**
 * A multi-language field drawn as HTML. The order matters: pick the language, clean the API text (inside SafeHtml), and
 * only then add the site's own markup (the notice for a missing translation, the `replace` values). The cleaning drops
 * every attribute, so the site's markup comes after it and must be built from escaped parts.
 */
export const SafeHtmlMultiLang = ({
  json,
  addMissingTranslationInfo,
  replace,
}: {
  json?: TextValue;
  addMissingTranslationInfo?: boolean;
  replace?: { key: string; value: string }[];
}) => {
  const { t, i18n, getMultilangHtml } = useAppTranslations();

  if (!json) return null;

  const picked = getMultilangHtml(json);
  if (!picked) return null;

  let prefix: string | undefined;
  if (
    addMissingTranslationInfo &&
    typeof json === "object" &&
    isEmptyHtml(json[i18n.language])
  ) {
    const notice = t(
      "translation.comingSoon",
      "Please bear with us. We are working on the English translation."
    );
    prefix = `<p class="translationMissing">${escapeHtml(notice)}</p>`;
  }

  return <SafeHtml html={picked} prefix={prefix} replace={replace} />;
};
