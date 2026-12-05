import { gql, NetworkStatus, type TypedDocumentNode } from "@apollo/client";
import { useQuery } from "@apollo/client/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ErrorMessage } from "~/components/ui/ErrorMessage";
import { ListedEvent } from "~/components/ui/ListedEvent";
import { LoadingIcon } from "~/components/ui/LoadingIcon";

import { Box, Flex, Grid } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { ListMore } from "~/components/ui/ListMore";
import { useListRestore } from "~/hooks/useListRestore";
import { ChevronDownIcon } from "~/components/ui/SVG";
import {
  FilterAccordionBody,
  FilterAccordionContent,
  FilterAccordionIndicator,
  FilterAccordionItem,
  FilterAccordionRoot,
  FilterAccordionTrigger,
} from "~/components/ui/FilterAccordion";
import { Footer } from "~/components/app/Footer";
import { MainContent } from "~/components/app/MainContent";
import { FieldCheckboxGroup } from "~/components/forms/FieldCheckboxGroup";
import { FieldRadioGroup } from "~/components/forms/FieldRadioGroup";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { yupResolver } from "@hookform/resolvers/yup";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { object } from "yup";

import NextHeadSeo from "next-head-seo";
import {
  useConfigContext,
  useMapContext,
  useSettingsContext,
} from "~/provider";
import {
  getMetaDescriptionContent,
  getMultilangSortedList,
  getSeoAppTitle,
} from "~/utils";
import { FieldInput } from "../forms/FieldInput";
import { PageTitle } from "../ui/PageTitle";

import { Calendar } from "../forms/Calendar";
import { keywordForAddress } from "./locationsShared";

const ONE_DAY = 1000 * 60 * 60 * 24;

const padTo2Digits = (num: number) => {
  return num.toString().padStart(2, "0");
};

const formatDate = (date: Date) => {
  return [
    date.getFullYear(),
    padTo2Digits(date.getMonth() + 1),
    padTo2Digits(date.getDate()),
  ].join("-");
};

const eventsQuery: TypedDocumentNode<any, any> = gql`
  query events($where: JSON, $orderBy: JSON, $pageIndex: Int, $pageSize: Int) {
    events(
      where: $where
      orderBy: $orderBy
      pageIndex: $pageIndex
      pageSize: $pageSize
    ) {
      totalCount
      events {
        id
        title
        slug
        firstEventDate
        lastEventDate
        address
        fullAddress
        terms {
          id
          taxonomyId
          name
        }
        dates {
          date
          begin
          end
        }
      }
    }
  }
`;

// The id comes last because it is unique: events of the same day with the same
// title would otherwise come back in no defined order, and paging could skip or repeat one.
const eventsOrderBy = (language: string) => [
  { firstEventDate: "asc" },
  { [`title_${language}`]: "asc" },
  { id: "asc" },
];

const initialQueryState = {
  where: {},
  pageSize: 50,
  pageIndex: 0,
};

// The day a filter in the address names, at the start of that day; null without one or when it cannot be read.
const getCustomDateOfFilter = (filter?: string): Date | null => {
  try {
    const urlParams = new URLSearchParams(filter);
    if (!urlParams.get("customDate")) return null;
    return new Date(
      new Date(urlParams.get("customDate") as string).setHours(0, 0, 0, 0)
    );
  } catch {
    return null;
  }
};

const EventsFilterSchema = object().shape({});

export const ModuleComponentEvents = ({ filter }: { filter?: string }) => {
  const cultureMap = useMapContext();
  const resultRef = useRef<HTMLDivElement>(null);
  const config = useConfigContext();
  const { t, i18n, getMultilangValue } = useAppTranslations();

  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [isKeywordOpened, setKeywordIsOpen] = useState(false);
  // The query the list shows now; the filter effect compares against it to see whether a fetch is due.
  const currentQueryStateRef = useRef<any>({
    where: {
      ...initialQueryState.where,
      dates: {
        some: {
          date: {
            lt: new Date(
              new Date().setHours(0, 0, 0, 0) +
                ONE_DAY * config.eventLookAheadDays
            ),
          },
        },
      },
    },
    orderBy: eventsOrderBy(i18n.language),
  });

  const extendedValidationSchema = EventsFilterSchema;
  // The day the visitor picked, with the filter it was picked under; a new filter brings its own day.
  const [pickedDate, setPickedDate] = useState<{
    filter: string | undefined;
    day: Date | null;
  } | null>(null);
  const customDate: Date | null =
    pickedDate && pickedDate.filter === filter
      ? pickedDate.day
      : getCustomDateOfFilter(filter);

  const settings = useSettingsContext();

  useEffect(() => {
    if (cultureMap) cultureMap.showCurrentView();
  }, [cultureMap]);

  const { data, loading, error, fetchMore, refetch, networkStatus } = useQuery(
    eventsQuery,
    {
      notifyOnNetworkStatusChange: true,
      variables: {
        ...initialQueryState,
        where: {
          ...initialQueryState.where,
          dates: {
            some: {
              date: {
                lt: new Date(
                  new Date().setHours(0, 0, 0, 0) +
                    ONE_DAY * config.eventLookAheadDays
                ),
              },
            },
          },
        },
        orderBy: eventsOrderBy(i18n.language),
      },
    }
  );

  // Going back to the list shows the pages that were loaded before; every other visit starts at the first page.
  const restore = useListRestore({
    list: "events",
    pageSize: initialQueryState.pageSize,
    enabled: true,
    count: data?.events?.events?.length ?? 0,
    totalCount: data?.events?.totalCount ?? 0,
    refetch,
    fetchMore,
  });

  const formMethods = useForm<any>({
    mode: "onTouched",
    resolver: yupResolver(extendedValidationSchema),
  });

  const { handleSubmit, reset, getValues, setValue, control } = formMethods;

  const onSubmit = async () => {
    // the filter works on every change; there is nothing to send
  };

  // The terms that have events.
  const activeTermsET: any[] = useMemo(
    () =>
      settings?.taxonomies?.eventType?.terms?.filter(
        (t: any) => t._count?.events > 0
      ) ?? [],
    [settings?.taxonomies?.eventType?.terms]
  );
  const activeTermsAccessibility: any[] = useMemo(
    () =>
      settings?.taxonomies?.accessibility?.terms?.filter(
        (t: any) => t._count?.events > 0
      ) ?? [],
    [settings?.taxonomies?.accessibility?.terms]
  );
  // The filter sections that are open at the start: the ones the filter in the address uses.
  const accordionDefaultIndex: string[] = useMemo(() => {
    const urlParams = new URLSearchParams(filter);
    const aDI: string[] = [];
    if (urlParams.get("date") && urlParams.get("date") !== "all")
      aDI.push("range");
    if (urlParams.get("s")) aDI.push("keyword");
    if (urlParams.get("tet")) aDI.push("eventType");
    if (urlParams.get("tacc")) aDI.push("accessibility");
    return aDI;
  }, [filter]);

  useEffect(() => {
    let resetVars = {};
    if (settings?.taxonomies) {
      if (settings?.taxonomies?.eventType?.terms) {
        resetVars = {
          ...resetVars,
          customDate: null,
          eventDateRange: "all",
          eventType: [],
        };
      }

      if (settings?.taxonomies?.accessibility?.terms) {
        if (activeTermsAccessibility.length) {
          resetVars = {
            ...resetVars,
            accessibility: [],
          };
        }
      }

      reset(resetVars);
    }
  }, [settings?.taxonomies, activeTermsAccessibility, reset]);

  useEffect(() => {
    if (filter) {
      const urlParams = new URLSearchParams(filter);

      const tets: string[] = urlParams.get("tet")
        ? (urlParams.get("tet")?.split(",") ?? [])
        : [];

      const taccs: string[] = urlParams.get("tacc")
        ? (urlParams.get("tacc")?.split(",") ?? [])
        : [];

      reset({
        s: urlParams.get("s") ?? "",
        customDate: getCustomDateOfFilter(filter),
        eventDateRange: urlParams.get("date") ?? "all",
        eventType: tets.map((id) => id.toString()),
        accessibility: taccs.map((id) => id.toString()),
      });
    }
  }, [filter, reset]);

  const watchedValues = useWatch({ control });
  const watchVariables = JSON.stringify(watchedValues);
  // Whether any filter is set; the reset button waits for one.
  const isFiltered =
    (watchedValues?.eventDateRange ?? "all") !== "all" ||
    !!watchedValues?.eventType?.length ||
    !!watchedValues?.accessibility?.length ||
    (watchedValues?.s?.trim()?.length ?? 0) > 2;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the values are read with getValues; the effect runs when any of them changes
  useEffect(() => {
    const allVars = getValues();

    const where: any = [];
    const termsEventType = allVars?.eventType?.map((id: string) =>
      parseInt(id)
    );

    if (termsEventType?.length) {
      where.push({
        terms: {
          some: {
            id: {
              in: termsEventType,
            },
          },
        },
      });
    }

    const termsAcc = allVars?.accessibility?.map((id: string) => parseInt(id));
    if (termsAcc?.length) {
      where.push({
        terms: {
          some: {
            id: {
              in: termsAcc,
            },
          },
        },
      });
    }

    if (allVars?.eventDateRange && allVars?.eventDateRange !== "all") {
      if (allVars?.eventDateRange === "ownDate") {
        if (allVars?.customDate) {
          where.push({
            dates: {
              some: {
                AND: [
                  {
                    date: {
                      gte: allVars?.customDate.toISOString(),
                    },
                  },
                  {
                    date: {
                      lt: new Date(
                        allVars?.customDate.getTime() + ONE_DAY
                      ).toISOString(),
                    },
                  },
                ],
              },
            },
          });
        }
      } else {
        let begin = new Date(new Date().setHours(0, 0, 0, 0));
        let end = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY);

        switch (allVars?.eventDateRange) {
          case "tomorrow":
            begin = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY);
            end = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY * 2);
            break;

          case "weekend": {
            // Monday to Friday: the coming Saturday and Sunday. On Saturday
            // and Sunday the weekend that is running, from today to Monday.
            const weekday = begin.getDay();
            if (weekday === 6) {
              end = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY * 2);
            } else if (weekday === 0) {
              end = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY);
            } else {
              begin = new Date(
                new Date().setHours(0, 0, 0, 0) + ONE_DAY * (6 - weekday)
              );
              end = new Date(
                new Date().setHours(0, 0, 0, 0) + ONE_DAY * (8 - weekday)
              );
            }
            break;
          }

          case "7days":
            begin = new Date(new Date().setHours(0, 0, 0, 0));
            end = new Date(new Date().setHours(0, 0, 0, 0) + ONE_DAY * 7);
            break;
        }
        where.push({
          dates: {
            some: {
              AND: [
                {
                  date: {
                    gte: begin.toISOString(),
                  },
                },
                {
                  date: {
                    lt: end.toISOString(),
                  },
                },
              ],
            },
          },
        });
      }
    }

    if (allVars?.s?.trim() && allVars.s.trim().length > 2) {
      where.push({
        fullText: {
          contains: allVars.s.trim(),
          mode: "insensitive",
        },
      });
    }

    let newQueryState = {
      ...currentQueryStateRef.current,
    };

    where.push({
      dates: {
        some: {
          date: {
            lt: new Date(
              new Date().setHours(0, 0, 0, 0) +
                ONE_DAY * config.eventLookAheadDays
            ),
          },
        },
      },
    });
    if (where?.length) {
      newQueryState = {
        ...newQueryState,
        where: {
          AND: where,
        },
      };
      //  } else {
      //   newQueryState = {
      //     ...newQueryState,
      //     where: {},
      //   };
    }

    if (
      JSON.stringify(currentQueryStateRef.current) !==
      JSON.stringify(newQueryState)
    ) {
      restore.load(newQueryState).then((kind) => {
        // a restored list stands where the visitor left it
        if (kind === "fresh" && !isInitialLoad) {
          resultRef?.current?.scrollIntoView({
            block: "center",
            behavior: "smooth",
          });
        }
        if (kind !== "stale") setIsInitialLoad(false);
      });

      const query: any = {
        s: allVars?.s?.trim() ?? "",
        date: allVars?.eventDateRange ?? "all",
        customDate: allVars?.customDate
          ? formatDate(allVars?.customDate)
          : null,
        tet: allVars.eventType ?? [],
        tacc: allVars.accessibility ?? [],
      };

      const queryString = Object.keys(query)
        .reduce((acc: any, key: string) => {
          if (key === "s" && query[key]?.length)
            return [...acc, `s=${keywordForAddress(query[key])}`];

          if (key === "date" && query[key])
            return [...acc, `date=${query[key]}`];

          if (query["date"] === "ownDate" && key === "customDate" && query[key])
            return [...acc, `customDate=${query[key]}`];

          if (Array.isArray(query[key]) && query[key]?.length)
            return [...acc, `${key}=${query[key].join(",")}`];

          return acc;
        }, [])
        .join("&");

      const queryStringEncoded = Object.keys(query)
        .reduce((acc: any, key: string) => {
          if (key === "s" && query[key]?.length)
            return [...acc, `s=${keywordForAddress(query[key])}`];

          if (key === "date" && query[key])
            return [...acc, `date=${query[key]}`];

          if (query["date"] === "ownDate" && key === "customDate" && query[key])
            return [...acc, `customDate=${query[key]}`];

          if (Array.isArray(query[key]) && query[key]?.length)
            return [
              ...acc,
              `${key}=${encodeURIComponent(query[key].join(","))}`,
            ];

          return acc;
        }, [])
        .join("&");

      let pathAs = i18n.language === "en" ? "/en/events" : "/veranstaltungen";

      if (window.history?.state?.as) {
        const lastElement = window.history?.state?.as.split("/").pop();

        if (lastElement !== "events" && lastElement !== "veranstaltungen") {
          pathAs = window.history?.state?.as.split("/").slice(0, -1).join("/");
        }
      }

      const baseUrl = [location.protocol, "//", location.host, pathAs].join("");

      window.history.replaceState(
        {
          ...window.history.state,
          url: `${pathAs}${queryStringEncoded ? `/${queryStringEncoded}` : ""}`,
          as: `${pathAs}${queryString ? `/${queryString}` : ""}`,
        },
        "",
        `${baseUrl}${queryString ? `/${queryString}` : ""}`
      );

      currentQueryStateRef.current = newQueryState;
    }
  }, [
    watchVariables,
    getValues,
    refetch,
    i18n?.language,
    filter,
    config.eventLookAheadDays,
    isInitialLoad,
    restore.load,
  ]);

  const totalCount: number = data?.events?.totalCount ?? 0;
  const resultText =
    totalCount === 1
      ? t("events.totalCount_one", "{{totalCount}} event found", {
          totalCount,
        })
      : t("events.totalCount_other", "{{totalCount}} events found", {
          totalCount,
        });

  const urlParams = new URLSearchParams(filter);

  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${config.baseUrl}${
          i18n.language === "en" ? "/en/events" : "/veranstaltungen"
        }`}
        title={`${t("events.page.title", "Events")} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(settings?.defaultMetaDesc)
        )}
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
            <PageTitle
              h1
              type="high"
              title={t("events.page.title", "Events")}
            />

            <FormProvider {...formMethods}>
              <form noValidate onSubmit={handleSubmit(onSubmit)}>
                {accordionDefaultIndex && (
                  <FilterAccordionRoot defaultValue={accordionDefaultIndex}>
                    <FilterAccordionItem value="range">
                      <h2>
                        <FilterAccordionTrigger pt="0" className="tabbedFocus">
                          <Box
                            textStyle="larger"
                            flex="1"
                            textAlign="left"
                            fontWeight="bold"
                          >
                            {t("events.filter.title.dateRange", "Date (range)")}
                          </Box>
                          <FilterAccordionIndicator
                            asChild
                            color="cm.accentLight"
                            fontSize="2xl"
                          >
                            <ChevronDownIcon aria-hidden />
                          </FilterAccordionIndicator>
                        </FilterAccordionTrigger>
                      </h2>
                      <FilterAccordionContent>
                        <FilterAccordionBody pb={4}>
                          <Box>
                            <FieldRadioGroup
                              id="eventDateRange"
                              name="eventDateRange"
                              isRequired={false}
                              label={t(
                                "events.filter.title.eventDateRange",
                                "Date range"
                              )}
                              defaultValue={
                                (urlParams.get("date") as string) ?? "all"
                              }
                              options={[
                                {
                                  label: t(
                                    "events.filter.eventDateRange.all",
                                    "All"
                                  ),
                                  id: "all",
                                },
                                {
                                  label: t(
                                    "events.filter.eventDateRange.today",
                                    "Today"
                                  ),
                                  id: "today",
                                },
                                {
                                  label: t(
                                    "events.filter.eventDateRange.tomorrow",
                                    "Tomorrow"
                                  ),
                                  id: "tomorrow",
                                },
                                {
                                  label: t(
                                    "events.filter.eventDateRange.weekend",
                                    "Upcoming weekend"
                                  ),
                                  id: "weekend",
                                },
                                {
                                  label: t(
                                    "events.filter.eventDateRange.next7days",
                                    "Next 7 days"
                                  ),
                                  id: "7days",
                                },
                                {
                                  label: t(
                                    "events.filter.eventDateRange.chooseDate",
                                    "Select own date"
                                  ),
                                  id: "ownDate",
                                },
                              ]}
                            />
                            {getValues("eventDateRange") === "ownDate" && (
                              <Box mt="1em" mb="1em">
                                <Calendar
                                  value={customDate}
                                  onDateSelect={(day) => {
                                    setValue("customDate", day);
                                    setPickedDate({ filter, day });
                                  }}
                                />
                              </Box>
                            )}
                          </Box>
                        </FilterAccordionBody>
                      </FilterAccordionContent>
                    </FilterAccordionItem>
                    <FilterAccordionItem
                      value="keyword"
                      css={{
                        "& > div": {
                          overflow: isKeywordOpened
                            ? "visible !important"
                            : undefined,
                        },
                      }}
                    >
                      <h2>
                        <FilterAccordionTrigger
                          pt="0"
                          className="tabbedFocus"
                          onClick={() => {
                            setKeywordIsOpen(!isKeywordOpened);
                          }}
                        >
                          <Box
                            textStyle="larger"
                            flex="1"
                            textAlign="left"
                            fontWeight="bold"
                          >
                            {t(
                              "locations.filter.title.keyword",
                              "Search by keyword"
                            )}
                          </Box>
                          <FilterAccordionIndicator
                            asChild
                            color="cm.accentLight"
                            fontSize="2xl"
                          >
                            <ChevronDownIcon aria-hidden />
                          </FilterAccordionIndicator>
                        </FilterAccordionTrigger>
                      </h2>

                      <FilterAccordionContent>
                        <FilterAccordionBody pt={2} pb={4}>
                          <FieldInput
                            type="text"
                            name="s"
                            id="s"
                            label={t("quicksearch.placeholder", "Keyword")}
                            settings={{
                              hideLabel: true,
                              placeholder: t(
                                "quicksearch.placeholder",
                                "Keyword"
                              ),
                            }}
                          />
                        </FilterAccordionBody>
                      </FilterAccordionContent>
                    </FilterAccordionItem>
                    {activeTermsET?.length > 0 && (
                      <FilterAccordionItem value="eventType">
                        <h2>
                          <FilterAccordionTrigger
                            pt={0}
                            className="tabbedFocus"
                          >
                            <Box
                              textStyle="larger"
                              flex="1"
                              textAlign="left"
                              fontWeight="bold"
                            >
                              {t(
                                "events.filter.title.eventType",
                                "Type of event"
                              )}
                            </Box>
                            <FilterAccordionIndicator
                              asChild
                              color="cm.accentLight"
                              fontSize="2xl"
                            >
                              <ChevronDownIcon aria-hidden />
                            </FilterAccordionIndicator>
                          </FilterAccordionTrigger>
                        </h2>
                        <FilterAccordionContent>
                          <FilterAccordionBody pt={2} pb={4}>
                            <FieldCheckboxGroup
                              id="eventType"
                              name="eventType"
                              isRequired={false}
                              label={t(
                                "events.filter.title.eventType",
                                "Type of event"
                              )}
                              type="checkbox"
                              options={getMultilangSortedList(
                                activeTermsET.map((term: any) => ({
                                  label: term.name,
                                  id: term.id,
                                })),
                                "label",
                                getMultilangValue
                              )}
                            />
                          </FilterAccordionBody>
                        </FilterAccordionContent>
                      </FilterAccordionItem>
                    )}
                    {activeTermsAccessibility?.length > 0 && (
                      <FilterAccordionItem value="accessibility">
                        <h2>
                          <FilterAccordionTrigger
                            pt="0"
                            className="tabbedFocus"
                          >
                            <Box
                              textStyle="larger"
                              flex="1"
                              textAlign="left"
                              fontWeight="bold"
                            >
                              {t(
                                "locations.filter.title.accessibility",
                                "Accessibility Information"
                              )}
                            </Box>
                            <FilterAccordionIndicator
                              asChild
                              color="cm.accentLight"
                              fontSize="2xl"
                            >
                              <ChevronDownIcon aria-hidden />
                            </FilterAccordionIndicator>
                          </FilterAccordionTrigger>
                        </h2>
                        <FilterAccordionContent>
                          <FilterAccordionBody pb={4}>
                            <FieldCheckboxGroup
                              id="accessibility"
                              name="accessibility"
                              isRequired={false}
                              label={t(
                                "locations.filter.title.accessibility",
                                "Accessibility Information"
                              )}
                              type="checkbox"
                              options={getMultilangSortedList(
                                activeTermsAccessibility.map((term: any) => ({
                                  label: term.name,
                                  id: term.id,
                                })),
                                "label",
                                getMultilangValue
                              )}
                            />
                          </FilterAccordionBody>
                        </FilterAccordionContent>
                      </FilterAccordionItem>
                    )}
                  </FilterAccordionRoot>
                )}

                <Flex pt={4} justifyContent="flex-end" w="100%">
                  <Button
                    variant="ghost"
                    disabled={!isFiltered}
                    onClick={() => {
                      reset({
                        s: "",
                        customDate: null,
                        eventDateRange: "all",
                        eventType: [],
                        accessibility: [],
                      });
                    }}
                  >
                    {t("form.filter.reset", "Reset all filters")}
                  </Button>
                </Flex>
              </form>
            </FormProvider>
            <Box pt="1.5em">
              <Flex
                textStyle="larger"
                borderColor="cm.accentDark"
                borderTop="1px solid"
                borderBottom="1px solid"
                justifyContent={
                  loading || restore.holding ? "center" : "flex-start"
                }
                h="50px"
                alignItems="center"
                ref={resultRef}
              >
                {(!data || loading || restore.holding) && (
                  <LoadingIcon my="0" />
                )}
                {!loading && !restore.holding && !error && (
                  <Box>{resultText}</Box>
                )}
                {error && <ErrorMessage type="dataLoad" />}
              </Flex>
            </Box>
            <Box w="100%">
              {data?.events?.events?.length > 0 && !restore.holding && (
                <Box mt="3" w="100%" {...restore.listProps}>
                  {data?.events?.events.map((event: any) => (
                    <ListedEvent key={`event-${event.id}`} event={event} />
                  ))}
                </Box>
              )}

              <ListMore
                count={data?.events?.events?.length ?? 0}
                totalCount={data?.events?.totalCount ?? 0}
                loading={loading}
                loadingMore={
                  loading && networkStatus === NetworkStatus.fetchMore
                }
                error={!!error}
                holding={restore.restoring}
                queryKey={restore.queryKey}
                label={t("events.loadMore", "Load more events")}
                showSpinner
                onLoadMore={() =>
                  fetchMore({
                    variables: {
                      pageIndex: Math.floor(
                        data?.events?.events?.length /
                          initialQueryState.pageSize
                      ),
                      pageSize: initialQueryState.pageSize,
                    },
                  })
                }
              />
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
