import type React from "react";

import { appConfig } from "~/config";
import { ConfigContext } from "./ConfigContext";

// context provider
export const ConfigContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  return (
    <ConfigContext.Provider value={appConfig}>
      {children}
    </ConfigContext.Provider>
  );
};
