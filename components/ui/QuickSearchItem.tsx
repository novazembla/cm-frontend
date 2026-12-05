import NextLink from "next/link";
import type { QuickSearchHit } from "~/types/api";

import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { SVG } from "~/components/ui/SVG";
import { Box, chakra } from "@chakra-ui/react";
import { useQuickSearchContext } from "~/provider";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";

export const QuickSearchItem = ({
  item,
  module,
}: {
  item: QuickSearchHit | null | undefined;
  module: string;
}) => {
  const { i18n, getMultilangValue } = useAppTranslations();
  const { onQuickSearchToggle } = useQuickSearchContext();
  const { isMobile } = useIsBreakPoint();

  if (!item) return null;

  let path = "";
  switch (module) {
    case "location":
      path = i18n.language === "de" ? "ort" : "location";
      break;

    case "event":
      path = i18n.language === "de" ? "veranstaltung" : "event";
      break;

    case "tour":
      path = i18n.language === "de" ? "tour" : "tour";
      break;

    case "page":
      path = i18n.language === "de" ? "seite" : "page";
      break;
  }

  return (
    <Box mt="2">
      <chakra.a
        asChild
        href={`/${path}/${getMultilangValue(item.slug)}`}
        textDecoration="none !important"
        display="flex !important"
        justifyContent="space-between"
        alignItems="center"
        border="none !important"
        textDecorationColor="none"
        padding="0 !important"
        pl={isMobile ? "0" : "8% !important"}
        transition="none"
      >
        <NextLink
          href={`/${path}/${getMultilangValue(item.slug)}`}
          locale={i18n.language}
          onClick={() => {
            onQuickSearchToggle();
          }}
        >
          <chakra.span display="block" pr="2">
            <chakra.span className="clampTwoLines" fontWeight="bold">
              <MultiLangValue json={item.title} />
            </chakra.span>
          </chakra.span>
          <chakra.span display="block">
            <SVG type="chevron_right" width={20} height={20} />
          </chakra.span>
        </NextLink>
      </chakra.a>
    </Box>
  );
};
