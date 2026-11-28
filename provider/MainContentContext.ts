import { createContext, useContext } from "react";

export type MainContentContextValue = {
  isMainContentOpen: boolean;
  isMainContentActive: boolean;
  setIsMainContentActive: (state: boolean) => void;
  setMainContentStatus: (state: boolean) => void;
  setMainContentFunctions: (open: () => void, close: () => void) => void;
  mainContentClose: () => void;
  mainContentOpen: () => void;
};

export const MainContentContext = createContext<MainContentContextValue>({
  isMainContentOpen: true,
  isMainContentActive: false,
  // Without a provider the context does nothing.
  setIsMainContentActive: () => undefined,
  setMainContentStatus: () => undefined,
  setMainContentFunctions: () => undefined,
  mainContentOpen: () => undefined,
  mainContentClose: () => undefined,
});

export const useMainContentContext = () => useContext(MainContentContext);
