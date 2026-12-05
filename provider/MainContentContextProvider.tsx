import type React from "react";
import { useState, useCallback, useRef } from "react";
import { MainContentContext } from "./MainContentContext";

// context provider
export const MainContentContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [isMainContentOpen, onMainContentToggle] = useState(true);
  const [isMainContentActive, setIsMainContentActive] = useState(false);
  const refOpen = useRef<(() => void) | null>(null);
  const refClose = useRef<(() => void) | null>(null);

  const setMainContentStatus = useCallback(
    (state: boolean) => onMainContentToggle(state),
    []
  );

  const setMainContentFunctions = useCallback(
    (open: () => void, close: () => void) => {
      refOpen.current = open;
      refClose.current = close;
    },
    []
  );

  const mainContentOpen = useCallback(() => {
    if (refOpen.current && typeof refOpen.current === "function")
      refOpen.current.call(null);
  }, []);

  const mainContentClose = useCallback(() => {
    if (refClose.current && typeof refClose.current === "function")
      refClose.current.call(null);
  }, []);

  return (
    <MainContentContext.Provider
      value={{
        isMainContentOpen,
        isMainContentActive,
        setIsMainContentActive,
        setMainContentStatus,
        setMainContentFunctions,
        mainContentOpen,
        mainContentClose,
      }}
    >
      {children}
    </MainContentContext.Provider>
  );
};
