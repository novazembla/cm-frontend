import { Box, chakra, Flex, VStack } from "@chakra-ui/react";
import { IconButton } from "~/components/ui/IconButton";
import { ActiveLink } from "~/components/ui/ActiveLink";

import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { SVG } from "~/components/ui/SVG";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { useConfigContext } from "~/provider";

import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";

import { Logo } from "./Logo";

// https://mmazzarolo.com/blog/2021-04-10-nextjs-scroll-restoration/

export const Footer = ({
  type = "full",
  noBackground,
}: {
  type?: string;
  noBackground?: boolean;
}) => {
  const config = useConfigContext();
  const { isMobile } = useIsBreakPoint();

  const { t, getMultilangValue, i18n } = useAppTranslations();

  return (
    <Box
      layerStyle={!noBackground ? "lightGray" : undefined}
      pt={{
        base: noBackground ? "40px" : "20px",
        sm: noBackground ? "40px" : "20px",
        md: noBackground ? "65px" : "45px",
        "2xl": "55px",
      }}
      px={{
        base: !noBackground || isMobile ? "20px" : 0,
        sm: !noBackground || isMobile ? "20px" : 0,
        md: "45px",
        xl: "45px",
      }}
      pb={{
        base: isMobile ? "100px" : !noBackground ? "20px" : 0,
        md: "45px",
        "2xl": "55px",
      }}
      role="contentinfo"
    >
      <Box
        mb={{
          base: "1em",
          md: "2em",
        }}
      >
        <Logo layout="full" />
      </Box>
      <Flex alignItems="flex-end" justifyContent="space-between">
        <Box
          w={{
            base: "auto",
            md: "50%",
          }}
        >
          <IconButton
            {...unstyledButtonProps}
            mb="1.5"
            aria-label={t("menu.button.backToTop", "Back to top")}
            icon={
              <SVG
                type="arrow-up"
                wrapped
                width={isMobile ? 17 : 22}
                height={isMobile ? 30 : 40}
                fill
              />
            }
            position="relative"
            borderRadius="0"
            p="0"
            className="svgHover tabbedFocus"
            paddingInlineStart="0"
            paddingInlineEnd="0"
            h="40px"
            w="20px"
            minW="20px"
            padding="0"
            bg="transparent"
            onClick={() => {
              if (window) {
                window.scrollTo({
                  top: 0,
                  behavior: "smooth",
                });
              }
            }}
          />
        </Box>
        <Flex
          css={{
            "& a": {
              mb: "0.6em",
              _last: {
                marginBottom: 0,
              },
            },
          }}
          w={{
            base: "75%",

            md: "50%",
          }}
          direction={{
            base: "column",
          }}
        >
          <chakra.nav
            alignSelf={isMobile ? "flex-end" : undefined}
            pr={isMobile ? "20px" : undefined}
            minW={isMobile ? "66.66%" : undefined}
            role="navigation"
            aria-label={t("navigation.secondary", "secondary navigation")}
          >
            <Flex
              direction="column"
              mb="1.6em"
              css={{
                "& a": {
                  mb: "0.6em",
                },
              }}
            >
              {config.nav.main.map((link: any, index: number) => {
                if (link.path[i18n?.language]) {
                  return (
                    <ActiveLink
                      key={`nav-link-${index}`}
                      href={getMultilangValue(link.path)}
                    >
                      <MultiLangValue json={link.title} />
                    </ActiveLink>
                  );
                }
                return null;
              })}
            </Flex>
            <Flex direction="column">
              {config.nav.footer.map((link: any, index: number) => {
                if (link.path[i18n?.language]) {
                  return (
                    <ActiveLink
                      key={`nav-link-${index}`}
                      href={getMultilangValue(link.path)}
                    >
                      <MultiLangValue json={link.title} />
                    </ActiveLink>
                  );
                }
                return null;
              })}
            </Flex>
          </chakra.nav>
        </Flex>
      </Flex>
      <chakra.nav
        aria-label={t(
          "navigation.sponsors",
          "project commissioners and sponsors"
        )}
        w={isMobile ? "66.66%" : "66.66%"}
        mt={isMobile ? "3em" : "5em"}
      >
        <VStack alignItems="flex-start">
          <chakra.a
            className="svgHover tabbedFocus"
            href="https://www.berlin.de/ba-lichtenberg/"
            display="inline-block"
            w="100%"
            h="0"
            pb="20%"
            position="relative"
            target="_blank"
            rel="noreferrer nofollow"
            title="Bezirksamt Lichtenberg von Berlin"
          >
            <chakra.span
              display="block"
              w="100%"
              h="100%"
              position="absolute"
              top="0"
              left="0"
            >
              <SVG
                className="svg black"
                type="ba_lichtenberg"
                alt="Logo Bezirksamt Lichtenberg von Berlin"
                fill
              />
            </chakra.span>
          </chakra.a>

          <chakra.a
            className="svgHover tabbedFocus"
            href="https://www.berlin.de/sen/web/"
            display="inline-block"
            w="100%"
            h="0"
            pb="18.18%"
            position="relative"
            target="_blank"
            rel="noreferrer nofollow"
            title="Senatsverwaltung für Wirtschaft, Energie und Betriebe"
          >
            <chakra.span
              display="block"
              w="100%"
              h="100%"
              position="absolute"
              top="0"
              left="0"
            >
              <SVG
                className="svg black"
                type="s_energie"
                alt="Logo Senatsverwaltung für Wirtschaft, Energie und Betriebe"
                fill
              />
            </chakra.span>
          </chakra.a>

          <chakra.a
            className="imgHover tabbedFocus"
            href={`https://www.visitberlin.de/${i18n.language}`}
            display="inline-block"
            w="60%"
            h="0"
            pb="20%"
            position="relative"
            target="_blank"
            rel="noreferrer nofollow"
            title={`${
              i18n.language === "de"
                ? "In Kooperation mit"
                : "In cooperation with"
            } Visit Berlin`}
          >
            <chakra.span
              display="block"
              w="100%"
              h="100%"
              position="absolute"
              top="0"
              left="0"
            >
              {/* biome-ignore lint/performance/noImgElement: a fixed logo from /public, styled with chakra; next/image would change its sizing */}
              <chakra.img
                src={`/img/visit_berlin_${i18n.language}.png`}
                width="100%"
                height="auto"
                alt="Logo Visit Berlin"
                css={{
                  _hover: {
                    opacity: 0.5,
                  },
                }}
              />
            </chakra.span>
          </chakra.a>
        </VStack>
      </chakra.nav>
    </Box>
  );
};
