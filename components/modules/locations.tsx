import { useState, useEffect, useRef, useCallback } from "react";
import { useLazyQuery, useQuery } from "@apollo/client/react";
import { ignoreAbort } from "~/services/ignoreAbort";

import { CardLocation } from "~/components/ui/CardLocation";
import { ErrorMessage } from "~/components/ui/ErrorMessage";
import { LoadingIcon } from "~/components/ui/LoadingIcon";
import dynamic from "next/dynamic";

import { Box, Flex, Grid } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";
import { ChevronDownIcon } from "~/components/ui/SVG";
import {
  FilterAccordionBody,
  FilterAccordionContent,
  FilterAccordionIndicator,
  FilterAccordionItem,
  FilterAccordionRoot,
  FilterAccordionTrigger,
} from "~/components/ui/FilterAccordion";
import { FieldCheckboxGroup } from "~/components/forms/FieldCheckboxGroup";
import { FieldInput } from "~/components/forms/FieldInput";
import { FieldSwitch } from "~/components/forms/FieldSwitch";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useForm, useWatch, FormProvider } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { boolean, object, mixed, number } from "yup";
import { MainContent } from "~/components/app/MainContent";
import { Footer } from "~/components/app/Footer";
import { useSettingsContext, useMapContext } from "~/provider";
import {
  getMetaDescriptionContent,
  getMultilangSortedList,
  getSeoAppTitle,
} from "~/utils";
import NextHeadSeo from "next-head-seo";

import {
  keywordForAddress,
  locationsIdsQuery,
  locationsQuery,
  locationsInitialQueryState,
  locationsOrderBy,
} from "./locationsShared";

import { PageTitle } from "../ui/PageTitle";

const LocationEmbedCodeSearch = dynamic(
  () => import("./locationEmbedCodeSearch")
);

export const LocationsFilterSchema = object().shape({});

// A term is offered in the filter when a location carries it. The event place term is the exception: no location
// carries it, it stands for the events with an own place, so it is a candidate; it is shown only while the map has
// such an event (see `shownTerms`).
const isEventPlaceTerm = (term: any, eventPlaceTermId: unknown) =>
  eventPlaceTermId != null && Number(term.id) === Number(eventPlaceTermId);

const isListedTerm = (term: any, eventPlaceTermId: unknown) =>
  term._count?.locations > 0 || isEventPlaceTerm(term, eventPlaceTermId);

export const ModuleComponentLocations = ({
  filter,
  type = "listing",
}: {
  type: string;
  filter?: string;
}) => {
  const { t, i18n, getMultilangValue } = useAppTranslations();
  const resultRef = useRef<HTMLDivElement>(null);
  const cultureMap = useMapContext();

  const [isFiltered, setIsFiltered] = useState<boolean>(false);
  // Whether the ids query was asked for the current filter: its answer is what the map
  // draws. Apart from `isFiltered`, because the clause that hides reduced-visibility
  // locations is always in the query and the map must follow the list after a reset.
  const [mapFollowsIds, setMapFollowsIds] = useState<boolean>(false);
  // The event pins that match the filter. `eventFilterKey` names the filter the map follows now;
  // an answer for an older filter is dropped, and the map draws once the answer of the current one is in.
  const [eventPins, setEventPins] = useState<{
    key: number;
    ids: string[];
  } | null>(null);
  const [eventFilterKey, setEventFilterKey] = useState(0);
  // What the map was last asked to show for the filter, so that a later change of its view can ask for it again.
  const shownIdsRef = useRef<string[] | null>(null);
  // Whether the places the map follows come from a filter of the visitor: only then does the map fit them. Without
  // one (only the clause that hides reduced-visibility locations) the map keeps its first view.
  const fitsFilterRef = useRef<boolean>(false);
  const eventFilterKeyRef = useRef(0);
  const [isKeywordOpened, setKeywordIsOpen] = useState(false);
  const [currentMapView, setCurrentMapView] = useState("clustered");
  const setMapView = (view: "clustered" | "unclustered") =>
    cultureMap?.setView(view);
  const [iframeQuery, setIframeQuery] = useState("");

  const [currentQueryState, setCurrentQueryState] = useState<any>({
    where: locationsInitialQueryState.where,
    orderBy: locationsOrderBy(i18n.language),
  });

  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [extendedValidationSchema, setExtendedValidationSchema] = useState(
    LocationsFilterSchema
  );

  const settings = useSettingsContext();

  // Whether the map has an event with an own place. Unknown, failed or none: the event place term is not listed.
  const [mapHasEventPins, setMapHasEventPins] = useState(false);
  useEffect(() => {
    let current = true;
    if (!cultureMap) return;
    Promise.resolve(cultureMap.hasEventPins())
      .then((has) => {
        if (current) setMapHasEventPins(has === true);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [cultureMap]);

  // The terms the panel shows. The form is not reset when the feed answers, so a term chosen by the URL stays chosen.
  const shownTerms = (terms: any[]) =>
    terms.filter(
      (term) =>
        mapHasEventPins || !isEventPlaceTerm(term, settings?.eventPlaceTermId)
    );

  const { data, loading, error, fetchMore, refetch } = useQuery(
    locationsQuery,
    {
      notifyOnNetworkStatusChange: true,
      variables: {
        ...locationsInitialQueryState,
        orderBy: locationsOrderBy(i18n.language),
      },
    }
  );

  const [layzLocationIdsQuery, layzLocationIdsQueryResult] =
    useLazyQuery(locationsIdsQuery);

  const formMethods = useForm<any>({
    mode: "onTouched",
    resolver: yupResolver(extendedValidationSchema),
    defaultValues: {
      s: "",
      cluster: true,
      and: false,
      targetAudience: [],
      typeOfInstitution: [],
      typeOfOrganisation: [],
      accessibility: [],
    },
  });

  const { handleSubmit, reset, getValues, control } = formMethods;

  const onSubmit = async () => {};

  const [activeTermsToI, setActiveTermsToI] = useState([]);
  const [activeTermsToO, setActiveTermsToO] = useState([]);
  const [activeTermsTA, setActiveTermsTA] = useState([]);
  const [activeTermsAccessibility, setActiveTermsAccessibility] = useState([]);
  const [accordionDefaultIndex, setAccordionDefaultIndex] = useState<
    string[] | null
  >(null);

  useEffect(() => {
    let resetVars = {};
    if (settings?.taxonomies) {
      if (settings?.taxonomies?.typeOfInstitution?.terms) {
        const terms = settings?.taxonomies?.typeOfInstitution?.terms?.reduce(
          (acc: any, t: any) => {
            if (isListedTerm(t, settings?.eventPlaceTermId)) return [...acc, t];

            return acc;
          },
          []
        );

        if (terms?.length) {
          resetVars = {
            ...resetVars,
            typeOfInstitution: [],
          };
        }
        setActiveTermsToI(terms);
      }
      if (settings?.taxonomies?.typeOfOrganisation?.terms) {
        const terms = settings?.taxonomies?.typeOfOrganisation?.terms?.reduce(
          (acc: any, t: any) => {
            if (isListedTerm(t, settings?.eventPlaceTermId)) return [...acc, t];

            return acc;
          },
          []
        );

        if (terms?.length) {
          resetVars = {
            ...resetVars,
            typeOfOrganisation: [],
          };
        }
        setActiveTermsToO(terms);
      }
      if (settings?.taxonomies?.targetAudience?.terms) {
        const terms = settings?.taxonomies?.targetAudience?.terms?.reduce(
          (acc: any, t: any) => {
            if (isListedTerm(t, settings?.eventPlaceTermId)) return [...acc, t];

            return acc;
          },
          []
        );

        if (terms?.length) {
          resetVars = {
            ...resetVars,
            targetAudience: [],
          };
        }
        setActiveTermsTA(terms);
      }

      if (settings?.taxonomies?.accessibility?.terms) {
        const terms = settings?.taxonomies?.accessibility?.terms?.reduce(
          (acc: any, t: any) => {
            if (isListedTerm(t, settings?.eventPlaceTermId)) return [...acc, t];

            return acc;
          },
          []
        );

        if (terms?.length) {
          resetVars = {
            ...resetVars,
            accessibility: [],
          };
        }
        setActiveTermsAccessibility(terms);
      }

      resetVars = {
        ...resetVars,
        s: "",
        cluster: true,
        and: false,
      };

      reset(resetVars);
    }
  }, [settings?.taxonomies, settings?.eventPlaceTermId, reset]);

  useEffect(() => {
    if (filter) {
      const urlParams = new URLSearchParams(filter);
      const tois: string[] = urlParams.get("toi")
        ? (urlParams.get("toi")?.split(",") ?? [])
        : [];

      const toos: string[] = urlParams.get("too")
        ? (urlParams.get("too")?.split(",") ?? [])
        : [];

      const tas: string[] = urlParams.get("ta")
        ? (urlParams.get("ta")?.split(",") ?? [])
        : [];

      const taccs: string[] = urlParams.get("tacc")
        ? (urlParams.get("tacc")?.split(",") ?? [])
        : [];

      reset({
        s: urlParams.get("s") ?? "",
        cluster: !(urlParams.get("cluster") === "0"),
        and: urlParams.get("and") === "1",
        typeOfInstitution: tois.map((id) => id.toString()),
        typeOfOrganisation: toos.map((id) => id.toString()),
        targetAudience: tas.map((id) => id.toString()),
        accessibility: taccs.map((id) => id.toString()),
      });
    }
  }, [filter, reset]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: kept from the ESLint rule, the effect runs once on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    const urlParams = new URLSearchParams(filter);
    const aDI: string[] = [];
    if (urlParams.get("s")) aDI.push("keyword");
    if (urlParams.get("toi")) aDI.push("institution");
    if (urlParams.get("ta")) aDI.push("audience");
    if (urlParams.get("too")) aDI.push("organisation");
    if (urlParams.get("tacc")) aDI.push("accessibility");
    if (urlParams.get("and") === "1" || urlParams.get("cluster") === "0")
      aDI.push("other");

    if (urlParams.get("cluster") === "0") {
      setCurrentMapView("unclustered");
      setMapView("unclustered");
    } else {
      setMapView("clustered");
    }
    cultureMap?.showCurrentView();

    setAccordionDefaultIndex(aDI);
    setIsFiltered(aDI.length > 0);

    return () => {
      cultureMap?.setCurrentViewData(undefined, true);
      cultureMap?.showCurrentView();
    };
  }, []);

  // Puts the ids of the filter on the map.
  const applyFilteredIds = () => {
    const ids = layzLocationIdsQueryResult.data?.locationIds?.ids;
    if (!cultureMap || !ids || eventPins?.key !== eventFilterKey) return false;
    const shown = [...ids.map((id: any) => `loc-${id}`), ...eventPins.ids];
    shownIdsRef.current = shown;
    cultureMap.setFilteredViewData(shown);
    return true;
  };

  useEffect(() => {
    if (
      mapFollowsIds &&
      !layzLocationIdsQueryResult.loading &&
      !layzLocationIdsQueryResult.error &&
      layzLocationIdsQueryResult.data?.locationIds?.ids &&
      cultureMap &&
      applyFilteredIds()
    ) {
      if (fitsFilterRef.current) cultureMap?.fitToCurrentViewBounds();
      cultureMap?.showCurrentView();
    }
  }, [
    layzLocationIdsQueryResult.loading,
    layzLocationIdsQueryResult.error,
    layzLocationIdsQueryResult.data,
    cultureMap,
    mapFollowsIds,
    currentMapView,
    eventPins,
    eventFilterKey,
  ]);

  const watchVariables = JSON.stringify(useWatch({ control }));
  useEffect(() => {
    const allVars = getValues();

    let where: any = [];
    let termsWhere: any = [];
    let allTerms: any[] = [];

    const termsToI = allVars?.typeOfInstitution?.map((id: string) =>
      parseInt(id)
    );
    if (termsToI?.length > 0) {
      allTerms = [...termsToI];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsToI.map((t: number) => ({
            terms: {
              some: {
                id: {
                  in: [t],
                },
              },
            },
          })),
        ];
      }
    }

    const termsToO = allVars?.typeOfOrganisation?.map((id: string) =>
      parseInt(id)
    );
    if (termsToO?.length) {
      allTerms = [...allTerms, ...termsToO];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsToO.map((t: number) => ({
            terms: {
              some: {
                id: {
                  in: [t],
                },
              },
            },
          })),
        ];
      }
    }

    const termsTA = allVars?.targetAudience?.map((id: string) => parseInt(id));
    if (termsTA?.length) {
      allTerms = [...allTerms, ...termsTA];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsTA.map((t: number) => ({
            terms: {
              some: {
                id: {
                  in: [t],
                },
              },
            },
          })),
        ];
      }
    }

    const termsAcc = allVars?.accessibility?.map((id: string) => parseInt(id));
    if (termsAcc?.length) {
      allTerms = [...allTerms, ...termsAcc];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsAcc.map((t: number) => ({
            terms: {
              some: {
                id: {
                  in: [t],
                },
              },
            },
          })),
        ];
      }
    }

    if (allTerms?.length && (allVars?.and === "0" || allVars?.and === false)) {
      termsWhere.push({
        terms: {
          some: {
            id: {
              in: allTerms,
            },
          },
        },
      });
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
      ...currentQueryState,
    };

    if (termsWhere?.length) {
      if (allVars?.and === "1" || allVars?.and === true) {
        where.push({
          AND: termsWhere,
        });
      } else {
        where.push({
          OR: termsWhere,
        });
      }
    }

    // reducedVisibility
    // if no particulair Type Of Institution has been selected all
    // reduced visiblity terms should be hidden.
    if (!termsToI?.length) {
      where.push({
        AND: {
          primaryTerms: {
            none: {
              id: {
                in: settings.reducedVisibilityTermIds,
              },
            },
          },
        },
      });
    }

    if (where?.length) {
      newQueryState = {
        ...newQueryState,
        where: {
          AND: where,
        },
      };
    } else {
      newQueryState = {
        ...newQueryState,
        where: {},
      };
    }

    if (allVars?.cluster) {
      setMapView("clustered");
      setCurrentMapView("clustered");
    } else {
      setMapView("unclustered");
      setCurrentMapView("unclustered");
    }

    if (JSON.stringify(currentQueryState) !== JSON.stringify(newQueryState)) {
      refetch({
        ...newQueryState,
        pageIndex: 0,
        pageSize: locationsInitialQueryState.pageSize,
      }).then(() => {
        if (!isInitialLoad) {
          resultRef?.current?.scrollIntoView({
            block: "center",
            behavior: "smooth",
          });
        }
        setIsInitialLoad(false);
      });

      setMapFollowsIds(where.length > 0);
      fitsFilterRef.current = where.length > 1 || termsToI?.length > 0;
      if (where.length > 0) {
        if (type === "listing") {
          const key = eventFilterKeyRef.current + 1;
          eventFilterKeyRef.current = key;
          setEventFilterKey(key);
          setEventPins(null);
          shownIdsRef.current = null;
          const eventFilter = {
            s: allVars?.s?.trim() ?? "",
            terms: allTerms,
            and: allVars?.and === "1" || allVars?.and === true,
            hideReducedVisibility: !termsToI?.length,
          };
          Promise.resolve(cultureMap?.loadEventPinIds(eventFilter) ?? [])
            .catch(() => [] as string[])
            .then((ids) => {
              if (eventFilterKeyRef.current === key) setEventPins({ key, ids });
            });
          ignoreAbort(
            layzLocationIdsQuery({
              variables: {
                where: newQueryState.where,
              },
            })
          );
        }
      } else {
        shownIdsRef.current = null;
        cultureMap?.setCurrentViewData(undefined, true);
        cultureMap?.showCurrentView();
      }
      // The clause that hides reduced-visibility locations is always there, so it
      // does not count as a filter.
      setIsFiltered(
        where.length > 1 ||
          termsToI?.length > 0 ||
          allVars?.and === "1" ||
          allVars?.and === true ||
          !allVars?.cluster
      );
      setCurrentQueryState(newQueryState);
      setCurrentPageIndex(0);
    }

    // Setting the view loads the data of every location. When the answer of the filter came first, the map is asked
    // for the filtered places again, so they are the last thing it is asked to show.
    if (shownIdsRef.current) cultureMap?.setFilteredViewData(shownIdsRef.current);

    const query: any = {
      s: allVars?.s?.trim() ?? "",
      and: allVars?.and === "1" || allVars?.and === true,
      cluster: allVars?.cluster === "1" || allVars?.cluster === true,
      toi: allVars.typeOfInstitution ?? [],
      ta: allVars.targetAudience ?? [],
      too: allVars.typeOfOrganisation ?? [],
      tacc: allVars.accessibility ?? [],
    };

    const queryString = Object.keys(query)
      .reduce((acc: any, key: string) => {
        if (key === "s" && query[key]?.length)
          return [...acc, `s=${keywordForAddress(query[key])}`];

        if (key === "and" && query[key]) return [...acc, `and=1`];

        if (key === "cluster" && !query[key]) return [...acc, `cluster=0`];

        if (Array.isArray(query[key]) && query[key]?.length)
          return [...acc, `${key}=${query[key].join(",")}`];

        return acc;
      }, [])
      .join("&");

    const queryStringEncoded = Object.keys(query)
      .reduce((acc: any, key: string) => {
        if (key === "s" && query[key]?.length)
          return [...acc, `s=${keywordForAddress(query[key])}`];

        if (key === "and" && query[key]) return [...acc, `and=1`];

        if (key === "cluster" && !query[key]) return [...acc, `cluster=0`];

        if (Array.isArray(query[key]) && query[key]?.length)
          return [...acc, `${key}=${encodeURIComponent(query[key].join(","))}`];

        return acc;
      }, [])
      .join("&");

    if (type === "listing") {
      let pathAs = i18n.language === "en" ? "/en/map" : "/karte";

      if (window.history?.state?.as) {
        const lastElement = window.history?.state?.as.split("/").pop();

        if (lastElement !== "map" && lastElement !== "karte") {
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
    }

    if (type === "embed") {
      setIframeQuery(queryString);
    }
  }, [
    watchVariables,
    cultureMap,
    getValues,
    refetch,
    settings.reducedVisibilityTermIds,
    layzLocationIdsQuery,
    currentQueryState,
    i18n?.language,
    filter,
    type,
    setIsInitialLoad,
    isInitialLoad,
  ]);

  const totalCount: number = data?.locations?.totalCount ?? 0;
  const resultText =
    totalCount === 1
      ? t("locations.totalCount_one", "{{totalCount}} location found", {
          totalCount,
        })
      : t("locations.totalCount_other", "{{totalCount}} locations found", {
          totalCount,
        });

  const title =
    type === "embed"
      ? t("locations.embed.title.filter", "Filter")
      : t("locations.title", "Map");

  return (
    <MainContent>
      <NextHeadSeo
        canonical={`${i18n.language === "en" ? "/en/map" : "/karte"}`}
        title={`${title} - ${getSeoAppTitle(t)}`}
        maxDescriptionCharacters={300}
        description={getMetaDescriptionContent(
          getMultilangValue(settings?.defaultMetaDesc)
        )}
      />

      <Grid
        layerStyle="lightGray"
        w="100%"
        templateRows="1fr auto"
        templateColumns="100%"
        minH={{
          base: "calc(100vh - 60px)",
          xl: "calc(100vh - 80px)",
        }}
      >
        <Box px="20px" pt="0.5em">
          <PageTitle title={title} type="short" />
          <Box
            bg="#fff"
            borderRadius="lg"
            overflow="hidden"
            p={{
              base: "20px",
              md: "30px",
              "2xl": "35px",
            }}
          >
            <FormProvider {...formMethods}>
              <form noValidate onSubmit={handleSubmit(onSubmit)}>
                {accordionDefaultIndex && (
                  <FilterAccordionRoot defaultValue={accordionDefaultIndex}>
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
                        <FilterAccordionBody pt={2} pb="1em">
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
                    {shownTerms(activeTermsToI).length > 0 && (
                      <FilterAccordionItem value="institution">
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
                                "locations.filter.title.typeOfInstitution",
                                "Type of institution"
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
                              id="typeOfInstitution"
                              name="typeOfInstitution"
                              isRequired={false}
                              label={t(
                                "locations.filter.title.typeOfInstitution",
                                "Type of institution"
                              )}
                              type="checkbox"
                              options={getMultilangSortedList(
                                shownTerms(activeTermsToI).map((term: any) => ({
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
                    {shownTerms(activeTermsTA).length > 0 && (
                      <FilterAccordionItem value="audience">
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
                                "locations.filter.title.targetAudience",
                                "Target audience"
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
                              id="targetAudience"
                              name="targetAudience"
                              isRequired={false}
                              label={t(
                                "locations.filter.title.targetAudience",
                                "Target audience"
                              )}
                              type="checkbox"
                              options={getMultilangSortedList(
                                shownTerms(activeTermsTA).map((term: any) => ({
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
                    {shownTerms(activeTermsToO).length > 0 && (
                      <FilterAccordionItem value="organisation">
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
                                "locations.filter.title.typeOfOrganisation",
                                "Type of organisation"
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
                              id="typeOfOrganisation"
                              name="typeOfOrganisation"
                              isRequired={false}
                              label={t(
                                "locations.filter.title.typeOfOrganisation",
                                "Type of organisation"
                              )}
                              type="checkbox"
                              options={getMultilangSortedList(
                                shownTerms(activeTermsToO).map((term: any) => ({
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

                    {shownTerms(activeTermsAccessibility).length > 0 && (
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
                                shownTerms(activeTermsAccessibility).map(
                                  (term: any) => ({
                                    label: term.name,
                                    id: term.id,
                                  })
                                ),
                                "label",
                                getMultilangValue
                              )}
                            />
                          </FilterAccordionBody>
                        </FilterAccordionContent>
                      </FilterAccordionItem>
                    )}

                    <FilterAccordionItem value="other">
                      <h2>
                        <FilterAccordionTrigger pt="0" className="tabbedFocus">
                          <Box
                            textStyle="larger"
                            flex="1"
                            textAlign="left"
                            fontWeight="bold"
                          >
                            {t(
                              "locations.filter.title.settings",
                              "Other settings"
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
                          <Flex flexWrap="wrap">
                            <Flex
                              w={{ base: "100%", md: "50%" }}
                              justifyItems="center"
                              pr={{ md: "10px" }}
                              pb={{ base: "10px", md: "0" }}
                            >
                              <FieldSwitch
                                name="and"
                                label={
                                  <span>
                                    {t(
                                      "locations.filter.andRelationship",
                                      "Locations must match all the given terms"
                                    )}
                                  </span>
                                }
                                defaultChecked={false}
                              />
                            </Flex>
                            <Flex
                              w={{ base: "100%", md: "50%" }}
                              justifyItems="center"
                              pl={{ md: "10px" }}
                            >
                              <FieldSwitch
                                name="cluster"
                                label={
                                  <span>
                                    {t(
                                      "locations.filter.clusterResult",
                                      "Cluster result on map"
                                    )}
                                  </span>
                                }
                                defaultChecked={true}
                              />
                            </Flex>
                          </Flex>
                        </FilterAccordionBody>
                      </FilterAccordionContent>
                    </FilterAccordionItem>
                  </FilterAccordionRoot>
                )}
                <Flex pt={2} justifyContent="flex-end" w="100%">
                  <Button
                    variant="ghost"
                    disabled={!isFiltered}
                    onClick={() => {
                      reset({
                        s: "",
                        cluster: true,
                        and: false,
                        targetAudience: [],
                        typeOfInstitution: [],
                        typeOfOrganisation: [],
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
                justifyContent={loading ? "center" : "flex-start"}
                h="50px"
                alignItems="center"
                ref={resultRef}
              >
                {(!data || loading) && <LoadingIcon my="0" />}
                {!loading && !error && <Box>{resultText}</Box>}

                {error && <ErrorMessage type="dataLoad" />}
              </Flex>
              {!error && layzLocationIdsQueryResult.error && (
                <ErrorMessage type="dataLoad" />
              )}
            </Box>
          </Box>

          {type === "listing" && (
            <Box>
              {data?.locations?.locations?.length > 0 && (
                <Box mt="20px">
                  {data?.locations?.locations.map((location: any) => (
                    <Box key={`location-${location.id}`} pb="20px">
                      <CardLocation location={location} />
                    </Box>
                  ))}
                </Box>
              )}

              {data?.locations?.totalCount >
                data?.locations?.locations?.length &&
                !loading &&
                !error && (
                  <Box textAlign="center" mt="2em">
                    <Button
                      onClick={() => {
                        const nextPageIndex = Math.floor(
                          data?.locations?.locations?.length /
                            locationsInitialQueryState?.pageSize
                        );
                        fetchMore({
                          variables: {
                            pageIndex: nextPageIndex,
                          },
                        });
                        setCurrentPageIndex(nextPageIndex);
                      }}
                      variant="ghost"
                    >
                      {t("locations.loadMore", "Load more locations")}
                    </Button>
                  </Box>
                )}
            </Box>
          )}

          {type === "embed" && <LocationEmbedCodeSearch query={iframeQuery} />}
        </Box>
        <Footer noBackground />
      </Grid>
    </MainContent>
  );
};
