import {
  Box,
  chakra,
  Flex,
  AspectRatio,
  LinkBox,
  LinkOverlay,
} from "@chakra-ui/react";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { ApiImage } from "~/components/ui/ApiImage";
import { TrimmedTextWithBottomEdge } from "~/components/ui/TrimmedTextWithBottomEdge";
import { SVG } from "~/components/ui/SVG";
import { htmlToTrimmedString } from "~/utils";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useConfigContext, useSettingsContext } from "~/provider";

import NextLink from "next/link";
import type { CardLocationProps } from "~/types/props";

export const CardLocation = ({
  location,
  fillContainer = true,
}: CardLocationProps) => {
  const { t, i18n, getMultilangValue, getMultilangHtml } = useAppTranslations();
  const settings = useSettingsContext();
  const { isMobile } = useIsBreakPoint();

  const config = useConfigContext();

  let meta: string | undefined;
  let color = location ? config.colorDark : "#fff";
  let colorDark = config.colorDark;

  const primaryTerm = location?.primaryTerms?.[0];
  const firstTerm = location?.terms?.[0];
  if ((location?.primaryTerms?.length ?? 0) > 0) {
    meta = getMultilangValue(primaryTerm?.name);

    if (settings?.terms && String(primaryTerm?.id) in settings.terms) {
      const settingsTerm = settings.terms[Number(primaryTerm?.id)];
      color = settingsTerm.color ?? color;

      colorDark = settingsTerm.colorDark ?? settingsTerm.color ?? color;
    }
  } else if ((location?.terms?.length ?? 0) > 0) {
    meta = getMultilangValue(firstTerm?.name);
    if (
      settings?.terms &&
      settings?.taxonomies?.typeOfInstitution?.terms?.length &&
      String(firstTerm?.id) in settings.terms
    ) {
      const terms = location?.terms?.filter((t) =>
        settings?.taxonomies?.typeOfInstitution?.terms.find(
          (toit) => toit.id === t.id
        )
      );
      if (terms?.length) {
        meta = getMultilangValue(terms[0]?.name);
        color = settings.terms[terms[0]?.id].color ?? color;
        colorDark =
          settings.terms[terms[0]?.id].colorDark ??
          settings.terms[terms[0]?.id].color ??
          color;
      }
    }
  } else {
    meta = t("card.meta.location", "Location");
  }

  let type = "ort";
  if (i18n.language === "en") type = "location";

  const description = htmlToTrimmedString(
    getMultilangHtml(location.description) ?? "",
    200
  );

  return (
    <LinkBox
      as="article"
      data-id={location.id}
      bg="#fff"
      borderRadius="lg"
      overflow="hidden"
      w="100%"
      maxW={isMobile && !fillContainer ? "275px" : "100%"}
      h={isMobile && fillContainer ? "100%" : undefined}
      className="svgHover"
    >
      <Flex
        flexDirection={isMobile ? "column" : "row-reverse"}
        alignItems={isMobile ? "flex-end" : "flex-start"}
      >
        <Box w={isMobile ? "50%" : "33.33%"} pb={isMobile ? "0px" : "20px"}>
          <AspectRatio w="100%" ratio={3 / 2}>
            <Box bg={color}>
              {location?.heroImage?.id && (
                <Box
                  w="100%"
                  h="100%"
                  css={{
                    mixBlendMode: "screen",

                    "& img, & picture": {
                      filter: " grayscale(1)",
                    },
                  }}
                >
                  <ApiImage
                    id={location?.heroImage.id}
                    alt=""
                    meta={location?.heroImage.meta}
                    forceAspectRatioPB={66.66}
                    status={location?.heroImage.status}
                    sizes="(min-width: 45rem) 400px, 40vw"
                    objectFit="cover"
                    cropPosition={location?.heroImage?.cropPosition}
                    imgCssProps={{
                      borderTopRightRadius: "lg",
                    }}
                  />
                </Box>
              )}
            </Box>
          </AspectRatio>
        </Box>
        <Box
          px={{
            base: "20px",
            md: "30px",
            "2xl": "35px",
          }}
          pt={{
            base: "12px",
            md: "30px",
            "2xl": "35px",
          }}
          pb={isMobile ? "0px" : "20px"}
          w={isMobile ? "100%" : "66.66%"}
        >
          {meta && (
            <Flex
              textStyle="categoriesHighlight"
              color={colorDark}
              h="35px"
              alignItems="flex-end"
            >
              {meta}
            </Flex>
          )}
          <chakra.h2
            mb="0.3em !important"
            css={{
              "& a": {
                _hover: {
                  color: "#333 !important",
                },
              },
            }}
          >
            <LinkOverlay
              textStyle="headline"
              asChild
              textDecoration="none"
              minH={isMobile ? "50px" : undefined}
              className={`linkOverlay ${
                isMobile ? "clampTwoLines" : "clampThreeLines"
              }`}
            >
              <NextLink
                href={`${
                  i18n.language === "en" ? "/en" : ""
                }/${type}/${getMultilangValue(location.slug)}/`}
              >
                <MultiLangValue json={location.title} />
              </NextLink>
            </LinkOverlay>
          </chakra.h2>
        </Box>
      </Flex>

      <Box
        px={{
          base: "20px",
          md: "30px",
          "2xl": "35px",
        }}
        pb={{
          base: "20px",
          md: "30px",
          "2xl": "35px",
        }}
      >
        <Flex justifyContent="space-between" position="relative">
          <Box
            textStyle="card"
            w={isMobile ? "100%" : "66.66%"}
            minH={isMobile ? "60px" : undefined}
          >
            {isMobile ? (
              <TrimmedTextWithBottomEdge
                text={description}
                edgeWidth={60}
                numLines={3}
              />
            ) : (
              <Box className="clampFourLines">{description}</Box>
            )}
          </Box>
          <Box
            alignSelf="flex-end"
            css={{
              ...(isMobile
                ? {
                    position: "absolute",
                    bottom: "-6px",
                    right: 0,
                  }
                : {}),
            }}
          >
            <SVG
              type="arrow-right"
              width={isMobile ? 30 : 40}
              height={isMobile ? 17 : 22}
            />
          </Box>
        </Flex>
      </Box>
    </LinkBox>
  );
};
