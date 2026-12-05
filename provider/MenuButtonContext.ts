import { createContext, useContext } from "react";

export type MenuButtonContextValue = {
  isMenuOpen: boolean;
  onMenuToggle: () => void;
  onMenuClose: () => void;
  onMenuOpen: () => void;
};

export const MenuButtonContext = createContext<MenuButtonContextValue>({
  isMenuOpen: false,
  // Without a provider the context does nothing.
  onMenuToggle: () => undefined,
  onMenuClose: () => undefined,
  onMenuOpen: () => undefined,
});

export const useMenuButtonContext = () => useContext(MenuButtonContext);
