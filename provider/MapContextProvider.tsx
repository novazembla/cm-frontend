import React, { createContext, useContext } from "react";
import type { NextRouter } from "next/router";
import { useConfigContext, useSettingsContext } from "~/provider";
import { useAppTranslations } from "~/hooks/useAppTranslations";

import { CultureMap } from "~/services";
import { useRouter } from "next/router";

const MapContext = createContext<CultureMap | null>(null);

export const useMapContext = () => useContext(MapContext);

// The one map the whole app shares: created on the first render that has
// everything it needs, kept for the lifetime of the module.
let mapInstance: CultureMap | null = null;

const getMapInstance = (
  router: NextRouter | null,
  translationHelper: ReturnType<typeof useAppTranslations>,
  config: ReturnType<typeof useConfigContext>,
  settings: ReturnType<typeof useSettingsContext>,
) => {
  if (router && translationHelper && config && !mapInstance)
    mapInstance = new CultureMap(
      router,
      translationHelper,
      config,
      // A page whose props carry no settings still renders.
      settings?.reducedVisibilityTermIds ?? []
    );
  return mapInstance;
};

// context provider
export const MapContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const router = useRouter();

  const translationHelper = useAppTranslations();
  const config = useConfigContext();
  const settings = useSettingsContext();

  return (
    <MapContext.Provider
      value={getMapInstance(router, translationHelper, config, settings)}
    >
      {children}
    </MapContext.Provider>
  );
};
