import { createContext, useContext } from "react";
import type { QuickSearchResult } from "~/types";

export type QuickSearchContextValue = {
  quickSearchResult: Record<string, QuickSearchResult> | null;
  isQuickSearchOpen: boolean;
  setQuickSearchResult: (results: Record<string, QuickSearchResult>) => void;
  onQuickSearchToggle: () => void;
  onQuickSearchClose: () => void;
  onQuickSearchOpen: () => void;
};

export const QuickSearchContext = createContext<QuickSearchContextValue>({
  quickSearchResult: null,
  isQuickSearchOpen: false,
  // Without a provider the context does nothing.
  setQuickSearchResult: () => undefined,
  onQuickSearchToggle: () => undefined,
  onQuickSearchClose: () => undefined,
  onQuickSearchOpen: () => undefined,
});

export const useQuickSearchContext = () => useContext(QuickSearchContext);
