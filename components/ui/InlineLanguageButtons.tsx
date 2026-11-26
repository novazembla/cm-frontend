import React from "react";
import NextLink from "next/link";
import { HStack, Link } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { useConfigContext } from "~/provider";
import { useRouter } from "next/router";
import { useAppTranslations } from "~/hooks/useAppTranslations";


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
                  href={router.asPath}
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
