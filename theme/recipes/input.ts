import { defineRecipe } from "@chakra-ui/react";

// The Chakra UI 2 input (the `outline` look, sizes `md` and `sm`) as it rendered, with our changes. The focus and error colours
// are the ones the theme's default props gave (focus: cm.accentDark, error: red.400).
export const inputRecipe = defineRecipe({
  className: "chakra-input",
  base: {
    width: "100%",
    height: "10",
    fontSize: "md",
    px: "4",
    borderRadius: "md",
    minWidth: 0,
    outline: "2px solid transparent",
    outlineOffset: "2px",
    position: "relative",
    appearance: "none",
    transitionProperty: "common",
    transitionDuration: "normal",
    _disabled: {
      opacity: 0.4,
      cursor: "not-allowed",
    },
  },
  variants: {
    size: {
      md: {
        height: "10",
        fontSize: "md",
        px: "4",
        borderRadius: "md",
      },
      sm: {
        height: "8",
        fontSize: "sm",
        px: "3",
        borderRadius: "sm",
      },
    },
    variant: {
      outline: {
        border: "1px solid",
        borderColor: "cm.accentLight",
        bg: "#fff",
        _hover: {
          borderColor: "cm.accentLight",
        },
        _readOnly: {
          boxShadow: "none !important",
          userSelect: "all",
        },
        _invalid: {
          borderColor: "#F56565",
          boxShadow: "0 0 0 1px #F56565",
          _focus: {
            borderColor: "#fff",
            boxShadow: "0 0 3px 3px #E42B20",
          },
          _hover: {
            borderColor: "#fff",
            boxShadow: "0px 0 3px 3px #E42B20",
          },
        },
        _focusVisible: {
          zIndex: 1,
          borderColor: "#660D36",
          boxShadow: "0 0 0 1px #660D36",
        },
        borderRadius: "4px",
        _focus: {
          borderColor: "#fff",
          boxShadow: "0 0 3px 3px #E42B20",
        },
      },
    },
  },
  defaultVariants: { size: "md", variant: "outline" },
});
