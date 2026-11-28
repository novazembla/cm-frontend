import { useEffect, useMemo } from "react";
import { gql } from "@apollo/client";
import { ApiImage } from "~/components/ui/ApiImage";
import { MultiLangValue } from "~/components/ui/MultiLangValue";
import { SafeHtmlMultiLang } from "~/components/ui/SafeHtmlMultiLang";
import { escapeHtml } from "~/utils/sanitizeHtml";
import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
import { queryForBuild } from "~/services";
import { hasCredit } from "~/utils/hasCredit";
import {
  Box,
  Text,
  Grid,
  VStack,
} from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { GetStaticPaths, GetStaticProps } from "next";
import {
  useConfigContext,
  useMapContext,
  useSettingsContext,
} from "~/provider";
import { useRouter } from "next/router";
import {
  getMetaDescriptionContent,
  getSeoAppTitle,
  getSeoImage,
} from "~/utils";
import NextHeadSeo from "next-head-seo";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { PageTitle } from "~/components/ui/PageTitle";
import { settingsQueryPartial } from "~/graphql";

export const pageQuery = gql`
  query ($slug: String!) {
    ${settingsQueryPartial}
    page(slug: $slug) {
      id
      title
      slug
      intro
      content
      metaDesc
      heroImage {
        id
        status
        meta
        alt
        credits
        cropPosition
      }
    }
  }
`;

export const ModuleComponentPage = ({ page }: { page: any }) => {
  const router = useRouter();
  const cultureMap = useMapContext();
  const config = useConfigContext();
  const settings = useSettingsContext();

  const { getMultilangValue, i18n, t } = useAppTranslations();

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map shows its current view again on every route change, also when this page component stays mounted
  useEffect(() => {
    if (cultureMap) cultureMap.showCurrentView();
  }, [router.asPath, cultureMap]);

  // Worked out while rendering; the settings' own list stays in the order the API sent it.
  const typesOfOrganisation: string[] = useMemo(
    () =>
      [...(settings?.taxonomies?.typeOfInstitution?.terms ?? [])]
        .sort((t1: any, t2: any) => {
          if (getMultilangValue(t1.name) < getMultilangValue(t2.name))
            return -1;
          if (getMultilangValue(t1.name) > getMultilangValue(t2.name))
            return 1;
          return 0;
        })
        .map((type: any) => {
          // Name and colour come from the API but go into markup the site builds: the name is escaped, and a colour
          // with any character that is not part of a colour value is left out.
          const color = /^[#\w(),.%\s-]+$/.test(`${type.color}`)
            ? `background: ${escapeHtml(type.color)}; `
            : "";
          return `
          <div style="display:flex;align-items:center;margin: 0.2em 0;">
            <div style="width: 20px; height: 20px; border-radius: 20px; transform: translateY(-1px); ${color}margin-right: 0.35em"></div>
            ${escapeHtml(getMultilangValue(type.name))}
          </div>
        
        `;
        }),
    [settings, getMultilangValue]
  );

  return (
    <MainContent isDrawer>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en/page" : "/seite"
        }/${getMultilangValue(page?.slug)}`}
        title={`${getMultilangValue(page?.title)} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(page?.metaDesc),
          getMultilangValue(page?.intro)
        )}
        og={{
          image: getSeoImage(page?.heroImage),
        }}
      />

      <Grid
        w="100%"
        templateRows="1fr auto"
        templateColumns="100%"
        minH={{
          base: "calc(100vh - 60px)",
          xl: "calc(100vh - 80px)",
        }}
      >
        <Box layerStyle="pageBg">
          <Box layerStyle="page">
            <PageTitle h1 type="high" title={getMultilangValue(page.title)} />

            <Box color="cm.text" w="100%">
              {page.heroImage && page.heroImage.id && (
                <Box w="100%" mt="1em" mb="3em" position="relative">
                  <Box bg="#333">
                    <ApiImage
                      id={page.heroImage.id}
                      useImageAspectRatioPB
                      alt={getMultilangValue(page?.heroImage.alt)}
                      meta={page.heroImage.meta}
                      status={page.heroImage.status}
                      sizes="(min-width: 45rem) 700px, 100vw"
                    />
                  </Box>
                  {hasCredit(page.heroImage.credits) && (
                    <Text fontSize="xs" mt="0.5" color="cm.text">
                      {t("text.photo.credits", "©")}{" "}
                      <MultiLangValue json={page.heroImage.credits} />
                    </Text>
                  )}
                </Box>
              )}
              {page.intro && (
                <Box textStyle="larger" mb="3em" fontWeight="bold">
                  <SafeHtmlMultiLang json={page.intro} addMissingTranslationInfo />
                </Box>
              )}

              <SafeHtmlMultiLang
                json={page.content}
                addMissingTranslationInfo
                replace={[
                  {
                    key: "[list-type-of-institutions]",
                    value: typesOfOrganisation.join(""),
                  },
                ]}
              />

              {page?.slug?.de === "inhalte-vorschlagen" && (
                <VStack marginTop="6" alignItems="flex-start" gap="2">
                  <Button
                    onClick={() => {
                      router.push(
                        i18n.language === "en"
                          ? `/suggest-a-location`
                          : `/ort-vorschlagen`
                      );
                    }}
                    variant="ghost"
                    minW="160px"
                  >
                    {t(
                      "suggestContent.button.suggestLocation",
                      "Ort vorschlagen"
                    )}
                  </Button>

                  <Button
                    onClick={() => {
                      router.push(`/veranstaltung-vorschlagen`);
                    }}
                    variant="ghost"
                    minW="160px"
                  >
                    {t(
                      "suggestContent.button.suggestEvent",
                      "Veranstaltung vorschlagen"
                    )}
                  </Button>
                </VStack>
              )}
            </Box>
          </Box>
        </Box>
        <Box>
          <Footer />
        </Box>
      </Grid>
    </MainContent>
  );
};

export const ModulePageGetStaticPaths: GetStaticPaths = () => ({
  paths: [],
  fallback: "blocking",
});

export const ModulePageGetStaticProps: GetStaticProps = async (context) => {

  const accessToken = (context?.previewData as any)?.accessToken;

  const data = await queryForBuild({
    query: pageQuery,
    variables: {
      slug: context?.params?.slug,
    },
    ...(context?.preview && accessToken
      ? {
          context: {
            headers: {
              authorization: `Bearer ${accessToken}`,
            },
          },
        }
      : {}),
  });

  if (!data?.page)
    return {
      props: {},
      notFound: true,
      revalidate: 240,
    };

  return {
    props: {
      page: data?.page,
      frontendSettings: data?.frontendSettings,
    },
    revalidate: 3600,
  };
};
