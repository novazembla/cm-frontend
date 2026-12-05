import { createContext, useContext } from "react";

import type { CultureMap } from "~/services";

export const MapContext = createContext<CultureMap | null>(null);

export const useMapContext = () => useContext(MapContext);
