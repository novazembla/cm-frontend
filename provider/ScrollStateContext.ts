import { createContext, useContext } from "react";

export type ScrollContextScopes = "body" | "main" | "vertical";

export type ScrollContext = {
  get: (scope: ScrollContextScopes, key: string) => number;
  set: (scope: ScrollContextScopes, key: string, x: number) => void;
  isBack: () => boolean;
  wasBack: () => boolean;
  setIsBack: (state: boolean) => void;
  setWasBack: (state: boolean) => void;
  getPreviousPath: () => string;
  getCurrentPath: () => string;
  setCurrentPath: (path: string) => void;
};

export const scrollPositions: Record<
  ScrollContextScopes,
  Record<string, number>
> = {
  body: {},
  main: {},
  vertical: {},
};

// Without a provider the positions are still kept; the back-navigation state does nothing.
const scrollContext = {
  get: (scope: ScrollContextScopes, key: string) =>
    scrollPositions?.[scope]?.[key] ?? 0,
  set: (scope: ScrollContextScopes, key: string, x: number) => {
    scrollPositions[scope][key] = x;
  },
  isBack: () => false,
  wasBack: () => false,
  setIsBack: () => undefined,
  setWasBack: () => undefined,
  resetIsBack: () => undefined,
  getPreviousPath: () => "",
  getCurrentPath: () => "",
  setCurrentPath: () => undefined,
};

export const ScrollStateContext = createContext<ScrollContext>(scrollContext);

export const useScrollStateContext = () => useContext(ScrollStateContext);
