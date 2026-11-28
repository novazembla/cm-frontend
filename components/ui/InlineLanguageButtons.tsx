import React from "react";
import NextLink from "next/link";
import { HStack, Link } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { useConfigContext } from "~/provider";
import { useRouter } from "next/router";
import { useAppTranslations } from "~/hooks/useAppTranslations";

// The first path segment has a German and an English route name (the pages exist twice). A page without a twin
// (the event suggestion form) is not listed and keeps its path.
const routePairs: Record<string, Record<string, string>> = {
  de: {
    touren: "tours",
    ort: "location",
    veranstaltung: "event",
    veranstaltungen: "events",
    seite: "page",
    karte: "map",
    "ort-vorschlagen": "suggest-a-location",
  },
  en: {
    tours: "touren",
    location: "ort",
    event: "veranstaltung",
    events: "veranstaltungen",
    page: "seite",
    map: "karte",
    "suggest-a-location": "ort-vorschlagen",
  },
};

const pathForLanguage = (asPath: string, from: string) => {
  const match = asPath.match(/^\/([^/?#]+)(.*)$/);
  if (!match) return asPath;
  const [, first, rest] = match;
  const translated = routePairs[from]?.[first];
  if (!translated) return asPath;
  return `/${translated}${rest}`;
};

export const InlineLanguageButtons = () => {
  const config = useConfigContext();
  const { i18n , t} = useAppTranslations();

  const router = useRouter();

  return (
    <HStack gap="2">
      {config.activeLanguages &&
        config.activeLanguages
          .reduce((acc: any, lang: any) => {
            if (lang === i18n.language) return acc;

            acc.push(
              <Link
                textStyle="navigation"
                key={lang}
                asChild
                textTransform="uppercase"
                color="cm.accentLight"
                textDecoration="none !important"
                _hover={{ color: "cm.accentDark" }}
                title={
                  i18n.language === "de"
                    ? t(
                        "language.changeToEnglish",
                        "Change to English version"
                      )
                    : t(
                        "language.changeToGerman",
                        "Zur deutschen Version wechseln"
                      )
                }
              >
                <NextLink
                  href={pathForLanguage(router.asPath, i18n.language)}
                  locale={lang}
                >
                {lang}
                </NextLink>
              </Link>
            );
            return acc;
          }, [] as any)
          .map((e: any) => e)}
    </HStack>
  );
};
