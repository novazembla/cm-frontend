import { useState, useEffect, ChangeEvent, useRef, useMemo } from "react";
import { RemoveScroll } from "react-remove-scroll";
import FocusLock from "react-focus-lock";

import {
  Flex,
  Box,
  VisuallyHidden,
  Input,
  HStack,
  VStack,
  Field,
} from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { FieldLabel } from "~/components/forms/FieldLabel";
import { IconButton } from "~/components/ui/IconButton";

import { useQuickSearchContext, useSettingsContext } from "~/provider";
import { useIsBreakPoint } from "~/hooks/useIsBreakPoint";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useLazyQuery, gql } from "@apollo/client";
import { useForm, Controller } from "react-hook-form";
import { useMapContext } from "~/provider";

import { yupResolver } from "@hookform/resolvers/yup";
import { object, string, InferType } from "yup";

import { LoadingIcon } from "~/components/ui/LoadingIcon";
import { ErrorMessage } from "~/components/ui/ErrorMessage";
import { unstyledButtonProps } from "~/components/ui/unstyledButton";
import { SVG } from "~/components/ui/SVG";
import { PageTitle } from "~/components/ui/PageTitle";

import { QuickSearchResult } from "./QuickSearchResult";
import { MultiLangHtml } from "../ui/MultiLangHtml";
import { useRouter } from "next/router";

const debounce = (fn: Function, ms = 300) => {
  let timeoutId: ReturnType<typeof setTimeout>;
  return function (this: any, ...args: any[]) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn.apply(this, args), ms);
  };
};

const searchQuery = gql`
  query quickSearch($search: String!, $lang: String!, $modules: [String]!) {
    quickSearch(search: $search, lang: $lang, modules: $modules) {
      module
      totalCount
      items {
        id
        title
        type
        slug
        countTourStops
        geopoint {
          lat
          lng
        }
        dates {
          date
          begin
          end
        }
        locations {
          id
          slug

          title
          lat
          lng
        }
      }
    }
  }
`;

export const SearchFormSchema = object({
  search: string().min(3).required(),
});

export const QuickSearchForm = () => {
  const { t, i18n } = useAppTranslations();
  const inputFieldRef = useRef<HTMLInputElement | null>(null);
  const settings = useSettingsContext();
  const router = useRouter();

  const { isQuickSearchOpen, onQuickSearchToggle } = useQuickSearchContext();
  const { isMobile } = useIsBreakPoint();

  const [isActiveSearch, setIsActiveSearch] = useState(false);

  const [currentSearchTerm, setCurrentSearchTerm] = useState("");

  const modules = useMemo(() => {
    const modules = ["location", "page", "tour"];
    if (i18n.language === "de") {
      modules.push("event");
    }
    return modules;
  }, [i18n.language]);

  const [triggerSearch, { data, loading, error }] = useLazyQuery(searchQuery, {
    variables: { search: "", lang: i18n.language, modules },
    fetchPolicy: "network-only",
  });

  const [searchTerm, setSearchTerm] = useState("");

  const {
    handleSubmit,
    reset,
    control,
    formState: { isValid, isDirty, errors },
  } = useForm({
    mode: "onChange",
    resolver: yupResolver(SearchFormSchema),
    defaultValues: {
      search: "",
    },
  });

  const cultureMap = useMapContext();

  useEffect(() => {
    const qSEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isQuickSearchOpen) onQuickSearchToggle();
      }
    };

    if (typeof document !== "undefined") {
      document.body.addEventListener("keyup", qSEscape);
    }

    return () => {
      if (typeof document !== "undefined") {
        document.body.removeEventListener("keyup", qSEscape);
      }
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuickSearchOpen]);

  useEffect(() => {
    if (currentSearchTerm !== searchTerm) {
      if (searchTerm.length > 2) {
        triggerSearch({
          variables: {
            search: searchTerm,
            lang: i18n.language,
            modules,
          },
        });
      } else {
        // TODO: is it possible to show results in map for QS?
        // if (cultureMap) cultureMap.clear();
        // setQuickSearchResultInContext({});
      }
      setCurrentSearchTerm(searchTerm);
    }
  }, [
    searchTerm,
    triggerSearch,
    cultureMap,
    setCurrentSearchTerm,
    currentSearchTerm,
    i18n.language,
    modules,
    loading,
  ]);

  useEffect(() => {
    if (loading && !isActiveSearch) {
      setIsActiveSearch(true);
    }
  }, [loading, isActiveSearch]);

  const onSubmit = async (newData: InferType<typeof SearchFormSchema>) => {
    setSearchTerm(newData.search);
    if (!loading) {
      triggerSearch({
        variables: {
          search: newData.search,
          lang: i18n.language,
          modules,
        },
      });
    }
  };

  useEffect(() => {
    setSearchTerm("");
    setIsActiveSearch(false);
    reset({
      search: "",
    });

    if (isQuickSearchOpen && inputFieldRef.current && !isMobile) {
      inputFieldRef.current.focus();
    }
  }, [isQuickSearchOpen, reset, isMobile]);

  const isFieldInValid =
    (!isValid && isDirty) ||
    "search" in errors ||
    (searchTerm.length > 3 && (!data || data?.quickSearch?.length === 0));

  return (
    <RemoveScroll>
      <FocusLock>
        <Flex
          layerStyle="pageBg"
          w="100%"
          h="100%"
          minH="100%"
          overflowY="auto"
        >
          <Flex
            layerStyle="page"
            pt={{
              base: "77px",
              md: "77px",
              xl: "97px",
            }}
            css={{
              "& a": {
                display: "inline-block",
                marginBottom: "0.3em",
                _last: {
                  marginBottom: 0,
                },
                pb: "3px",
                mt: "0.5em",
                borderBottom: "1px solid #ff0",
                borderColor: "cm.accentLight",
              },
            }}
            w="100%"
            h="100vh"
            overflowY="auto"
            direction={{
              base: "column",
            }}
          >
            <Box
              position="relative"
              pb={{
                base: "60px",
                md: "20px",
              }}
            >
              <Box top="0px">
                <PageTitle
                  type="high"
                  title={t("quicksearch.title", "Search")}
                />

                <form noValidate onSubmit={handleSubmit(onSubmit)}>
                  <HStack>
                    <Field.Root invalid={isFieldInValid} required>
                      <VisuallyHidden>
                        <FieldLabel>Search</FieldLabel>
                      </VisuallyHidden>
                      <Controller
                        control={control}
                        name="search"
                        rules={{
                          required: true,
                        }}
                        render={({ field: { onChange, onBlur, ref } }) => {
                          return (
                            <Input
                              pl="2"
                              onBlur={onBlur}
                              onChange={(
                                event: ChangeEvent<HTMLInputElement>
                              ) => {
                                onChange(event);

                                debounce(() => {
                                  setSearchTerm(event.target.value);
                                }, 500)(); // <<< debounce returns a function
                              }}
                              aria-required="true"
                              placeholder={t(
                                "quicksearch.placeholder",
                                "Keyword"
                              )}
                              ref={(e: HTMLInputElement) => {
                                ref(e);
                                inputFieldRef.current = e; // you can still assign to ref
                              }}
                              css={{
                                "& [aria-invalid=true]": {
                                  borderTop: "10px",
                                  boxShadow: "0 0 0 1px #F56565 !important",
                                },
                              }}
                            />
                          );
                        }}
                      />
                    </Field.Root>
                    <IconButton
                      {...unstyledButtonProps}
                      icon={
                        <SVG
                          type="arrow-right"
                          wrapped width={isMobile ? 40 : 50} height={isMobile ? 17 : 22}
                          fill
                        />
                      }
                      borderRadius="0"
                      p="0"
                      className="svgHover"
                      paddingInlineStart="0"
                      paddingInlineEnd="0"
                      w={isMobile ? "30px" : "55px"}
                      h={isMobile ? "17px" : "22px"}
                      type="submit"
                      aria-label="Search"
                      value="submit"
                      padding="0"
                      bg="transparent"
                      _focus={{
                        outline: "solid 2px #E42B20",
                        outlineOffset: "5px",
                      }}
                    />
                  </HStack>
                </form>
              </Box>
              <Box mt="2">
                {loading && <LoadingIcon />}
                {error && <ErrorMessage type="dataLoad" />}
                {!error && !isActiveSearch && (
                  <Box marginTop="1.2em">
                    <MultiLangHtml json={settings?.quickSearchInfo} />
                  </Box>
                )}
                {!loading && searchTerm.length > 2 && isActiveSearch && (
                  <Box>
                    {data?.quickSearch?.length > 0 && (
                      <>
                        <Box
                          textStyle="categoriesHighlight"
                          my="1em"
                          textTransform="uppercase"
                          color="cm.text"
                          fontWeight="bold"
                        >
                          {t("quicksearch.found", "found ...")}
                        </Box>
                        <VStack marginTop="1.2em" alignItems="flex-start" marginBottom="1.2em">
                          <Button
                            onClick={() => {
                              if (i18n.language === "de") {
                                router.push(`/karte/s=${searchTerm}`);
                              } else {
                                router.push(`/en/map/s=${searchTerm}`);
                              }
                            }}
                            variant="ghost"
                            minW="160px"
                            mb="1em"
                          >
                            {t(
                              "quicksearch.gotoLocationSearch",
                              "Show results in location search"
                            )}
                          </Button>
                          {modules.includes("event") && (
                            <Button
                              onClick={() => {
                                if (i18n.language === "de") {
                                  router.push(
                                    `/veranstaltungen/s=${searchTerm}`
                                  );
                                } else {
                                  router.push(`/en/events/s=${searchTerm}`);
                                }
                              }}
                              variant="ghost"
                              minW="160px"
                            >
                              {t(
                                "quicksearch.gotoEventSearch",
                                "Show results in event search"
                              )}
                            </Button>
                          )}
                        </VStack>
                      </>
                    )}
                    {data?.quickSearch?.length > 0 && (
                      <>
                        <QuickSearchResult result={data?.quickSearch} />
                      </>
                    )}
                  </Box>
                )}

                {!loading &&
                  !error &&
                  data?.quickSearch?.length === 0 &&
                  isActiveSearch &&
                  searchTerm.length > 2 && (
                    <Box
                      textStyle="categoriesHighlight"
                      my="1em"
                      textTransform="uppercase"
                      color="cm.text"
                      fontWeight="bold"
                    >
                      {t("quicksearch.noResult", "No result for your search")}
                    </Box>
                  )}
              </Box>
              {!isMobile && (
                <IconButton
                  aria-label={t("menu.button.closeSearch", "Close search")}
                  icon={<SVG type="cross" wrapped width={60} height={60} fill />}
                  position="absolute"
                  top="0px"
                  right="-20px"
                  borderRadius="0"
                  p="0"
                  className="svgHover tabbedVisible"
                  paddingInlineStart="0"
                  paddingInlineEnd="0"
                  padding="0"
                  bg="transparent"
                  w="30px"
                  h="30px"
                  minW="30px"
                  overflow="hidden"
                  onClick={() => {
                    onQuickSearchToggle();
                  }}
                  transition="background-color 0.3s"
                  _hover={{
                    bg: "transparent",
                  }}
                  _active={{
                    bg: "transparent",
                  }}
                  _focus={{
                    bg: "transparent",
                    outline: "solid 2px #E42B20",
                    outlineOffset: "5px",
                  }}
                  transform={
                    isMobile ? "translateY(-5px) translateX(5px)" : undefined
                  }
                />
              )}
            </Box>
          </Flex>
        </Flex>
      </FocusLock>
    </RemoveScroll>
  );
};
export default QuickSearchForm;
