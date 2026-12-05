import { createContext, useContext } from "react";
import type { AppConfig } from "~/types";

import { appConfig } from "~/config";

export const ConfigContext = createContext<AppConfig>(appConfig);

export const useConfigContext = () => useContext(ConfigContext);
