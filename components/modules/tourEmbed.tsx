import { useEffect } from "react";

import { useMapContext, useSettingsContext } from "~/provider";

import { useAppTranslations } from "~/hooks/useAppTranslations";
import { createTourStops } from "./tourShared";
import type { TourPageProps } from "~/types/props";

export const ModuleComponentTourEmbed = ({ tour }: TourPageProps) => {
  const cultureMap = useMapContext();
  const settings = useSettingsContext();
  const { getMultilangValue } = useAppTranslations();

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ((tour?.tourStops?.length ?? 0) > 0 && settings && cultureMap) {
      if (tour?.path) {
        const stops = createTourStops(
          tour?.tourStops,
          getMultilangValue(tour?.slug),
          -1,
          settings
        );

        cultureMap.clearOnloadJobs();
        // As on the site's tour pages: without it a map that was ready first keeps the layer of all places under the stops.
        cultureMap.hideCurrentView();
        cultureMap.setTourPath(tour?.path);
        if (stops) cultureMap.setTourStops(stops);
        cultureMap.fitToCurrentTourBounds();
      }
    }
    return () => {
      if (cultureMap) cultureMap.clearHighlights();
    };
  }, [
    tour?.tourStops,
    tour?.path,
    settings,
    cultureMap,
    getMultilangValue,
    tour?.slug,
  ]);

  return null;
};
