import type React from "react";
import { useState } from "react";
import type { QuickSearchResult } from "~/types";
import { QuickSearchContext } from "./QuickSearchContext";

// context provider
export const QuickSearchContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [isQuickSearchOpen, onQuickSearchToggle] = useState(false);
  const [quickSearchResult, setQuickSearchResultState] = useState<
    Record<string, QuickSearchResult>
  >({});

  const setQuickSearchResult = (result: Record<string, QuickSearchResult>) => {
    if (JSON.stringify(result) !== JSON.stringify(quickSearchResult)) {
      setQuickSearchResultState(result);
    }
  };

  return (
    <QuickSearchContext.Provider
      value={{
        quickSearchResult,
        setQuickSearchResult,
        isQuickSearchOpen,
        onQuickSearchToggle: () => onQuickSearchToggle(!isQuickSearchOpen),
        onQuickSearchClose: () => onQuickSearchToggle(false),
        onQuickSearchOpen: () => onQuickSearchToggle(true),
      }}
    >
      {children}
    </QuickSearchContext.Provider>
  );
};
