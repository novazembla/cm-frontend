import { useState, useEffect } from "react";
import { useLazyQuery } from "@apollo/client/react";
import { ignoreAbort } from "~/services/ignoreAbort";

import { useMapContext } from "~/provider";

import {
  locationsIdsQuery,
  locationsInitialQueryState,
} from "./locationsShared";

export const ModuleComponentLocationsEmbed = ({
  filter,
}: {
  filter: string;
}) => {
  const cultureMap = useMapContext();

  const [isFiltered, setIsFiltered] = useState<boolean>(false);
  const [isInit, setIsInit] = useState(false);
  // The event pins that match the filter; null until the feed has answered.
  const [eventPinIds, setEventPinIds] = useState<string[] | null>(null);

  const [layzLocationIdsQuery, layzLocationIdsQueryResult] =
    useLazyQuery(locationsIdsQuery);

  useEffect(() => {
    if (
      isFiltered &&
      !layzLocationIdsQueryResult.loading &&
      !layzLocationIdsQueryResult.error &&
      layzLocationIdsQueryResult.data?.locationIds?.ids &&
      eventPinIds &&
      cultureMap
    ) {
      cultureMap?.setFilteredViewData([
        ...layzLocationIdsQueryResult.data.locationIds.ids.map(
          (id: any) => `loc-${id}`
        ),
        ...eventPinIds,
      ]);
      cultureMap?.renderCurrentView();
      cultureMap?.showCurrentView();
      cultureMap?.fitToCurrentViewBounds();
    }
  }, [
    layzLocationIdsQueryResult.loading,
    layzLocationIdsQueryResult.error,
    layzLocationIdsQueryResult.data,
    cultureMap,
    isFiltered,
    eventPinIds,
  ]);

  useEffect(() => {
    if (!cultureMap || isInit) return;

    let where: any = [];
    let termsWhere: any = [];
    let allTerms: any[] = [];

    const urlParams = new URLSearchParams(filter);

    const termsToI: string[] = urlParams.get("toi")
      ? (urlParams.get("toi")?.split(",") ?? [])
      : [];

    const termsToO: string[] = urlParams.get("too")
      ? (urlParams.get("too")?.split(",") ?? [])
      : [];

    const termsTA: string[] = urlParams.get("ta")
      ? (urlParams.get("ta")?.split(",") ?? [])
      : [];

    const termsAcc: string[] = urlParams.get("tacc")
      ? (urlParams.get("tacc")?.split(",") ?? [])
      : [];

    if (termsToI?.length) {
      allTerms = [...allTerms, ...termsToI.map((t: string) => parseInt(t))];
      if (urlParams.get("and") === "1") {
        termsWhere = [
          ...termsWhere,
          ...termsToI.map((t: string) => ({
            terms: {
              some: {
                id: {
                  in: [parseInt(t)],
                },
              },
            },
          })),
        ];
      }
    }

    if (termsToO?.length) {
      allTerms = [...allTerms, ...termsToO.map((t: string) => parseInt(t))];
      if (urlParams.get("and") === "1") {
        termsWhere = [
          ...termsWhere,
          ...termsToO.map((t: string) => ({
            terms: {
              some: {
                id: {
                  in: [parseInt(t)],
                },
              },
            },
          })),
        ];
      }
    }

    if (termsTA?.length) {
      allTerms = [...allTerms, ...termsTA.map((t: string) => parseInt(t))];
      if (urlParams.get("and") === "1") {
        termsWhere = [
          ...termsWhere,
          ...termsTA.map((t: string) => ({
            terms: {
              some: {
                id: {
                  in: [parseInt(t)],
                },
              },
            },
          })),
        ];
      }
    }

    if (termsAcc?.length) {
      allTerms = [...allTerms, ...termsAcc.map((t: string) => parseInt(t))];
      if (urlParams.get("and") === "1") {
        termsWhere = [
          ...termsWhere,
          ...termsAcc.map((t: string) => ({
            terms: {
              some: {
                id: {
                  in: [parseInt(t)],
                },
              },
            },
          })),
        ];
      }
    }

    if (
      allTerms?.length &&
      (urlParams.get("and") === "0" || !urlParams.get("and"))
    ) {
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

    const s = (urlParams.get("s") ?? "").trim();

    if (s.length > 2) {
      where.push({
        fullText: {
          contains: s,
          mode: "insensitive",
        },
      });
    }

    const ids: string[] = urlParams.get("ids")
      ? (urlParams.get("ids")?.split(",") ?? [])
      : [];

    if (ids?.length > 0) {
      where.push({
        id: {
          in: ids.map((id: string) => parseInt(id)),
        },
      });
    }

    // An empty id list selects no location: nothing to ask the API for.
    const isEmptyIdList = urlParams.get("ids") === "";

    let newQueryState = {};

    if (termsWhere?.length) {
      if (urlParams.get("and") === "1") {
        where.push({
          AND: termsWhere,
        });
      } else {
        where.push({
          OR: termsWhere,
        });
      }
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

    if (urlParams.get("cluster") === "0") {
      cultureMap?.setView("unclustered");
    } else {
      cultureMap?.setView("clustered");
    }

    cultureMap?.clearOnloadJobs();

    if (isEmptyIdList) {
      cultureMap?.setFilteredViewData([]);
      cultureMap?.renderCurrentView();
      cultureMap?.showCurrentView();
      setIsFiltered(false);
    } else if (where.length > 0) {
      ignoreAbort(
        layzLocationIdsQuery({
          variables: {
            where: (newQueryState as any).where,
          },
        })
      );
      if (ids.length > 0) {
        // hand-picked locations: no events
        setEventPinIds([]);
      } else {
        Promise.resolve(
          cultureMap?.loadEventPinIds({
            s: s.length > 2 ? s : "",
            terms: allTerms,
            and: urlParams.get("and") === "1",
            hideReducedVisibility: false,
          }) ?? []
        )
          .catch(() => [] as string[])
          .then(setEventPinIds);
      }
      setIsFiltered(true);
    } else {
      cultureMap?.setCurrentViewData(undefined, true);
      cultureMap?.renderCurrentView();
      // no filter: the map's first view, not a fit to every place
      cultureMap?.showFirstView();
      setIsFiltered(false);
    }
    setIsInit(true);
  }, [
    cultureMap,
    layzLocationIdsQuery,
    setIsFiltered,
    filter,
    isInit,
    setIsInit,
  ]);

  return <></>;
};
