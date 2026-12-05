import type React from "react";
import { useCallback, useRef } from "react";
import {
  scrollPositions,
  ScrollStateContext,
  type ScrollContextScopes,
} from "./ScrollStateContext";

// context provider
export const ScrollStateContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const currentPathInMemory = useRef("");
  const previousPathInMemory = useRef("");
  const refIsBack = useRef<boolean>(false);
  const refWasBack = useRef<boolean>(false);

  const get = useCallback((scope: ScrollContextScopes, key: string) => {
    return scrollPositions?.[scope]?.[key] ?? 0;
  }, []);

  const set = useCallback(
    (scope: ScrollContextScopes, key: string, x: number) => {
      scrollPositions[scope][key] = x;
    },
    []
  );

  const setIsBack = useCallback((state: boolean) => {
    refIsBack.current = state;
  }, []);

  const setWasBack = useCallback((state: boolean) => {
    refWasBack.current = state;
  }, []);

  const isBack = useCallback(() => {
    return refIsBack.current;
  }, []);

  const wasBack = useCallback(() => {
    return refWasBack.current;
  }, []);

  const setCurrentPath = useCallback((path: string) => {
    if (path && currentPathInMemory.current !== path) {
      previousPathInMemory.current = `${currentPathInMemory.current}`;
      currentPathInMemory.current = `${path}`;
    }
  }, []);

  const getPreviousPath = useCallback(() => previousPathInMemory.current, []);
  const getCurrentPath = useCallback(() => currentPathInMemory.current, []);

  return (
    <ScrollStateContext.Provider
      value={{
        set,
        get,
        getPreviousPath,
        getCurrentPath,
        setCurrentPath,
        isBack,
        wasBack,
        setIsBack,
        setWasBack,
      }}
    >
      {children}
    </ScrollStateContext.Provider>
  );
};
