import type React from "react";
import { useState } from "react";
import { MenuButtonContext } from "./MenuButtonContext";

// context provider
export const MenuButtonContextProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [isMenuOpen, onMenuToggle] = useState(false);
  return (
    <MenuButtonContext.Provider
      value={{
        isMenuOpen,
        onMenuToggle: () => {
          onMenuToggle(!isMenuOpen);

          if (!isMenuOpen) {
            if (typeof document !== "undefined") {
              setTimeout(() => {
                document.querySelector<HTMLElement>("#menu")?.focus();
              }, 200);
            }
          }
        },
        onMenuClose: () => onMenuToggle(false),
        onMenuOpen: () => onMenuToggle(true),
      }}
    >
      {children}
    </MenuButtonContext.Provider>
  );
};
