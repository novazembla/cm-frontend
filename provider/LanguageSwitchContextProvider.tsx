import type React from "react";
import { useState } from "react";
import {
  createLanguageSwitchStore,
  LanguageSwitchContext,
} from "./LanguageSwitchContext";

// One store for the whole app; the value never changes, so no consumer re-renders because of the provider.
export const LanguageSwitchContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [store] = useState(createLanguageSwitchStore);
  return (
    <LanguageSwitchContext.Provider value={store}>
      {children}
    </LanguageSwitchContext.Provider>
  );
};
