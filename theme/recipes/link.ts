import { defineRecipe } from "@chakra-ui/react";

// The Chakra UI 2 link as it rendered, with our changes.
export const linkRecipe = defineRecipe({
  className: "chakra-link",
  base: {
    transitionProperty: "common",
    transitionDuration: "fast",
    transitionTimingFunction: "ease-out",
    cursor: "pointer",
    textDecoration: "none",
    outline: "2px solid transparent",
    outlineOffset: "2px",
    color: "inherit",
    _hover: {
      textDecoration: "underline",
    },
    _focusVisible: {
      boxShadow: "outline",
    },
    _focus: {
      boxShadow: "none",
    },
  },
});
