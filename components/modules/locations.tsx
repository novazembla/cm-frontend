import { useState, useEffect, useMemo, useRef } from "react";
import type { ListQueryVars, ListWhere, Term } from "~/types/api";
import { NetworkStatus } from "@apollo/client";
import { useLazyQuery, useQuery } from "@apollo/client/react";
import { ignoreAbort } from "~/services/ignoreAbort";

import { CardLocation } from "~/components/ui/CardLocation";
import { ErrorMessage } from "~/components/ui/ErrorMessage";
import { LoadingIcon } from "~/components/ui/LoadingIcon";
import dynamic from "next/dynamic";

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
import { FieldCheckboxGroup } from "~/components/forms/FieldCheckboxGroup";
import { FieldInput } from "~/components/forms/FieldInput";
import { FieldSwitch } from "~/components/forms/FieldSwitch";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { useForm, useWatch, FormProvider } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { object } from "yup";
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

const LocationEmbedCodeSearch = dynamic(() =>
  import("./locationEmbedCodeSearch").then((m) => m.LocationEmbedCodeSearch)
);

const LocationsFilterSchema = object().shape({});

type LocationsFilterValues = {
  s?: string;
  cluster?: boolean | string;
  and?: boolean | string;
  targetAudience?: string[];
  typeOfInstitution?: string[];
  typeOfOrganisation?: string[];
  accessibility?: string[];
};

// A term is offered in the filter when a location carries it. The event place term is the exception: no location
// carries it, it stands for the events with an own place, so it is a candidate; it is shown only while the map has
// such an event (see `shownTerms`).
const isEventPlaceTerm = (term: Term, eventPlaceTermId: unknown) =>
  eventPlaceTermId != null && Number(term.id) === Number(eventPlaceTermId);

const isListedTerm = (term: Term, eventPlaceTermId: unknown) =>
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

  // The sections of the filter the address already uses; the filter is set when it uses any.
  const accordionDefaultIndex: string[] = useMemo(() => {
    const urlParams = new URLSearchParams(filter);
    const aDI: string[] = [];
    if (urlParams.get("s")) aDI.push("keyword");
    if (urlParams.get("toi")) aDI.push("institution");
    if (urlParams.get("ta")) aDI.push("audience");
    if (urlParams.get("too")) aDI.push("organisation");
    if (urlParams.get("tacc")) aDI.push("accessibility");
    if (urlParams.get("and") === "1" || urlParams.get("cluster") === "0")
      aDI.push("other");
    return aDI;
  }, [filter]);
  const [isFiltered, setIsFiltered] = useState<boolean>(
    accordionDefaultIndex.length > 0
  );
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
  const [currentMapView, setCurrentMapView] = useState(
    new URLSearchParams(filter).get("cluster") === "0"
      ? "unclustered"
      : "clustered"
  );
  const setMapView = (view: "clustered" | "unclustered") =>
    cultureMap?.setView(view);
  const [iframeQuery, setIframeQuery] = useState("");

  // The query the list shows now; the filter effect compares against it to see whether a fetch is due.
  const currentQueryStateRef = useRef<ListQueryVars>({
    where: locationsInitialQueryState.where,
    orderBy: locationsOrderBy(i18n.language),
  });

  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const extendedValidationSchema = LocationsFilterSchema;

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
      .catch(() => {
        // the answer stays unknown: the event place term is not listed
      });
    return () => {
      current = false;
    };
  }, [cultureMap]);

  // The terms the panel shows. The form is not reset when the feed answers, so a term chosen by the URL stays chosen.
  const shownTerms = (terms: Term[]) =>
    terms.filter(
      (term) =>
        mapHasEventPins || !isEventPlaceTerm(term, settings?.eventPlaceTermId)
    );

  const { data, loading, error, fetchMore, refetch, networkStatus } = useQuery(
    locationsQuery,
    {
      notifyOnNetworkStatusChange: true,
      variables: {
        ...locationsInitialQueryState,
        orderBy: locationsOrderBy(i18n.language),
      },
    }
  );

  // Going back to the map's list shows the pages that were loaded before; every other visit starts at the first page.
  // The search of the embed code is no page of its own and keeps no place.
  const restore = useListRestore({
    list: "locations",
    pageSize: locationsInitialQueryState.pageSize,
    enabled: type === "listing",
    count: data?.locations?.locations?.length ?? 0,
    totalCount: data?.locations?.totalCount ?? 0,
    refetch,
    fetchMore,
  });

  const [layzLocationIdsQuery, layzLocationIdsQueryResult] =
    useLazyQuery(locationsIdsQuery);

  const formMethods = useForm<LocationsFilterValues>({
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

  const onSubmit = async () => {
    // the filter works on every change; there is nothing to send
  };

  // The terms the panel may list: those with locations, and the event place term.
  const {
    activeTermsToI,
    activeTermsToO,
    activeTermsTA,
    activeTermsAccessibility,
  } = useMemo(() => {
    const listedTermsOf = (taxonomy: string): Term[] =>
      settings?.taxonomies?.[taxonomy]?.terms?.filter((t) =>
        isListedTerm(t, settings?.eventPlaceTermId)
      ) ?? [];
    return {
      activeTermsToI: listedTermsOf("typeOfInstitution"),
      activeTermsToO: listedTermsOf("typeOfOrganisation"),
      activeTermsTA: listedTermsOf("targetAudience"),
      activeTermsAccessibility: listedTermsOf("accessibility"),
    };
  }, [settings]);

  useEffect(() => {
    let resetVars = {};
    if (settings?.taxonomies) {
      if (activeTermsToI.length) {
        resetVars = { ...resetVars, typeOfInstitution: [] };
      }
      if (activeTermsToO.length) {
        resetVars = { ...resetVars, typeOfOrganisation: [] };
      }
      if (activeTermsTA.length) {
        resetVars = { ...resetVars, targetAudience: [] };
      }
      if (activeTermsAccessibility.length) {
        resetVars = { ...resetVars, accessibility: [] };
      }

      resetVars = {
        ...resetVars,
        s: "",
        cluster: true,
        and: false,
      };

      reset(resetVars);
    }
  }, [
    settings?.taxonomies,
    activeTermsToI,
    activeTermsToO,
    activeTermsTA,
    activeTermsAccessibility,
    reset,
  ]);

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

    if (new URLSearchParams(filter).get("cluster") === "0") {
      setMapView("unclustered");
    } else {
      setMapView("clustered");
    }
    cultureMap?.showCurrentView();

    return () => {
      cultureMap?.setCurrentViewData(undefined, true);
      cultureMap?.showCurrentView();
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the map's view (clustered or not) is not read here; changing it asks for the filtered places again, as the map forgets them when its view changes
  useEffect(() => {
    // Puts the ids of the filter on the map.
    const applyFilteredIds = () => {
      const ids = layzLocationIdsQueryResult.data?.locationIds?.ids;
      if (!cultureMap || !ids || eventPins?.key !== eventFilterKey)
        return false;
      const shown = [...ids.map((id) => `loc-${id}`), ...eventPins.ids];
      shownIdsRef.current = shown;
      cultureMap.setFilteredViewData(shown);
      return true;
    };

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
  // biome-ignore lint/correctness/useExhaustiveDependencies: the values are read with getValues; the effect runs when any of them changes
  useEffect(() => {
    const allVars = getValues();

    const where: ListWhere[] = [];
    let termsWhere: ListWhere[] = [];
    let allTerms: number[] = [];

    const termsToI = allVars?.typeOfInstitution?.map((id: string) =>
      parseInt(id, 10)
    );
    if (termsToI && termsToI.length > 0) {
      allTerms = [...termsToI];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsToI.map((t) => ({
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
      parseInt(id, 10)
    );
    if (termsToO?.length) {
      allTerms = [...allTerms, ...termsToO];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsToO.map((t) => ({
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

    const termsTA = allVars?.targetAudience?.map((id: string) =>
      parseInt(id, 10)
    );
    if (termsTA?.length) {
      allTerms = [...allTerms, ...termsTA];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsTA.map((t) => ({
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

    const termsAcc = allVars?.accessibility?.map((id: string) =>
      parseInt(id, 10)
    );
    if (termsAcc?.length) {
      allTerms = [...allTerms, ...termsAcc];
      if (allVars?.and === "1" || allVars?.and === true) {
        termsWhere = [
          ...termsWhere,
          ...termsAcc.map((t) => ({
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

    let newQueryState: ListQueryVars = {
      ...currentQueryStateRef.current,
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
      // The API takes a single condition as well as a list under AND, which the shared where type does not show.
      const hideReducedVisibility: Record<string, unknown> = {
        AND: {
          primaryTerms: {
            none: {
              id: {
                in: settings?.reducedVisibilityTermIds ?? [],
              },
            },
          },
        },
      };
      where.push(hideReducedVisibility);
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

    const mapView = allVars?.cluster ? "clustered" : "unclustered";
    setMapView(mapView);
    // biome-ignore lint/nursery/useReactCompiler: the map's view follows the form's cluster switch, which no handler of this component sees (the fields and the address set it too); the effect's other state changes follow the same form
    setCurrentMapView(mapView);

    if (
      JSON.stringify(currentQueryStateRef.current) !==
      JSON.stringify(newQueryState)
    ) {
      void restore.load(newQueryState).then((kind) => {
        // a restored list stands where the visitor left it
        if (kind === "fresh" && !isInitialLoad) {
          resultRef?.current?.scrollIntoView({
            block: "center",
            behavior: "smooth",
          });
        }
        if (kind !== "stale") setIsInitialLoad(false);
      });

      setMapFollowsIds(where.length > 0);
      fitsFilterRef.current = where.length > 1 || (termsToI?.length ?? 0) > 0;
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
          void Promise.resolve(cultureMap?.loadEventPinIds(eventFilter) ?? [])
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
          (termsToI?.length ?? 0) > 0 ||
          allVars?.and === "1" ||
          allVars?.and === true ||
          !allVars?.cluster
      );
      currentQueryStateRef.current = newQueryState;
    }

    // Setting the view loads the data of every location. When the answer of the filter came first, the map is asked
    // for the filtered places again, so they are the last thing it is asked to show. Setting the data hides the pins,
    // and the answer of the filter may have come first (a page that comes back from the history gets it at once from
    // the cache), so no later answer would show them: they are shown here.
    if (shownIdsRef.current) {
      cultureMap?.setFilteredViewData(shownIdsRef.current);
      cultureMap?.showCurrentView();
    }

    const query: Record<string, string | boolean | string[]> = {
      s: allVars?.s?.trim() ?? "",
      and: allVars?.and === "1" || allVars?.and === true,
      cluster: allVars?.cluster === "1" || allVars?.cluster === true,
      toi: allVars.typeOfInstitution ?? [],
      ta: allVars.targetAudience ?? [],
      too: allVars.typeOfOrganisation ?? [],
      tacc: allVars.accessibility ?? [],
    };

    const queryString = Object.keys(query)
      .reduce<string[]>((acc, key) => {
        const value = query[key];
        if (key === "s" && typeof value === "string" && value.length) {
          acc.push(`s=${keywordForAddress(value)}`);
          return acc;
        }

        if (key === "and" && value) {
          acc.push(`and=1`);
          return acc;
        }

        if (key === "cluster" && !value) {
          acc.push(`cluster=0`);
          return acc;
        }

        if (Array.isArray(value) && value.length) {
          acc.push(`${key}=${value.join(",")}`);
          return acc;
        }

        return acc;
      }, [])
      .join("&");

    const queryStringEncoded = Object.keys(query)
      .reduce<string[]>((acc, key) => {
        const value = query[key];
        if (key === "s" && typeof value === "string" && value.length) {
          acc.push(`s=${keywordForAddress(value)}`);
          return acc;
        }

        if (key === "and" && value) {
          acc.push(`and=1`);
          return acc;
        }

        if (key === "cluster" && !value) {
          acc.push(`cluster=0`);
          return acc;
        }

        if (Array.isArray(value) && value.length) {
          acc.push(`${key}=${encodeURIComponent(value.join(","))}`);
          return acc;
        }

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
    settings?.reducedVisibilityTermIds,
    layzLocationIdsQuery,
    i18n?.language,
    filter,
    type,
    isInitialLoad,
    restore.load,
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
                                shownTerms(activeTermsToI).map((term) => ({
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
                                shownTerms(activeTermsTA).map((term) => ({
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
                                shownTerms(activeTermsToO).map((term) => ({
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
                                  (term) => ({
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
              {!error && layzLocationIdsQueryResult.error && (
                <ErrorMessage type="dataLoad" />
              )}
            </Box>
          </Box>

          {type === "listing" && (
            <Box>
              {(data?.locations?.locations?.length ?? 0) > 0 &&
                !restore.holding && (
                  <Box mt="20px" {...restore.listProps}>
                    {data?.locations?.locations.map((location) => (
                      <Box key={`location-${location.id}`} pb="20px">
                        <CardLocation location={location} />
                      </Box>
                    ))}
                  </Box>
                )}

              <ListMore
                count={data?.locations?.locations?.length ?? 0}
                totalCount={data?.locations?.totalCount ?? 0}
                loading={loading}
                loadingMore={
                  loading && networkStatus === NetworkStatus.fetchMore
                }
                error={!!error}
                holding={restore.restoring}
                queryKey={restore.queryKey}
                label={t("locations.loadMore", "Load more locations")}
                showSpinner={false}
                onLoadMore={() =>
                  fetchMore({
                    variables: {
                      pageIndex: Math.floor(
                        Number(data?.locations?.locations?.length) /
                          locationsInitialQueryState.pageSize
                      ),
                      pageSize: locationsInitialQueryState.pageSize,
                    },
                  })
                }
              />
            </Box>
          )}

          {type === "embed" && <LocationEmbedCodeSearch query={iframeQuery} />}
        </Box>
        <Footer noBackground />
      </Grid>
    </MainContent>
  );
};
