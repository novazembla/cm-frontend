import { createContext, useContext } from "react";

export const SettingsContext = createContext<any>({});

export const useSettingsContext = () => useContext(SettingsContext);
