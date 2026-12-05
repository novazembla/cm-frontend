import type { I18n } from "next-i18next/pages";
import { useCallback } from "react";
import { useTranslation } from "next-i18next/pages";
import { useConfigContext } from "~/provider/ConfigContext";
import type { TextValue, Translated } from "~/types/api";
import { isEmptyHtml } from "~/utils";

export type TranslateOptions = Record<string, unknown>;

/** The `t` of the app: what i18next's `t` offers in the forms the site uses. */
export type AppT = {
  (key: string): string;
  (key: string, defaultValue: string): string;
  (key: string, options: TranslateOptions): string;
  (key: string, defaultValue: string, options: TranslateOptions): string;
};

export type AppTranslationHelper = {
  t: AppT;
  i18n: I18n;
  getMultilangValue: (data: TextValue) => string;
  getMultilangHtml: (
    data: TextValue,
    addMissingTranslationInfo?: boolean
  ) => string;
};

const isBlankText = (text: unknown) =>
  text === undefined ||
  text === null ||
  (typeof text === "string" && text.trim() === "");

/**
 * The text of a multi-language value: the page language first, then the default
 * language, then the first language that has a text. `undefined` when none has.
 */
const pickTranslation = (
  json: Translated,
  language: string,
  defaultLanguage: string | undefined,
  isEmpty: (text: string) => boolean
): string | undefined => {
  const order = [language, defaultLanguage ?? "", ...Object.keys(json)];
  const key = order.find((k) => !isEmpty(json[k]));
  return key === undefined ? undefined : `${json[key]}`;
};

export const useAppTranslations = (): AppTranslationHelper => {
  const config = useConfigContext();
  const { t, i18n } = useTranslation();

  const getMultilangValue = useCallback(
    (json: TextValue): string => {
      if (!json) return "";

      if (typeof json === "string") return json;

      const found = pickTranslation(
        json,
        i18n.language,
        config.defaultLanguage,
        isBlankText
      );
      if (found !== undefined) return found;

      const defaultText = json[config.defaultLanguage ?? ""];
      return (
        json[i18n.language] ??
        (defaultText ? `${defaultText}` : undefined) ??
        i18n.t("translationnotfound", "Trans. not found")
      );
    },
    [i18n, config]
  );

  const getMultilangHtml = useCallback(
    (json: TextValue, addMissingTranslationInfo?: boolean): string => {
      if (!json) return "";

      if (typeof json === "string") return json;

      let value = json[i18n.language];

      if (isEmptyHtml(value)) {
        const found = pickTranslation(
          json,
          i18n.language,
          config.defaultLanguage,
          isEmptyHtml
        );
        if (found !== undefined) {
          value = addMissingTranslationInfo
            ? `<p class="translationMissing">${t(
                "translation.comingSoon",
                "Please bear with us. We are working on the English translation."
              )}</p>${found}`
            : found;
        }
      }

      if (!value) return "";

      return value;
    },
    [i18n, config, t]
  );

  return {
    t,
    i18n,
    getMultilangValue,
    getMultilangHtml,
  };
};
