import { defineRecipe } from "@chakra-ui/react";

// The Chakra UI 2 textarea (the `outline` look, size `md`) as it rendered, with our changes. The theme's default focus and
// error colours did not reach the textarea, so it keeps the library's blue and red.
export const textareaRecipe = defineRecipe({
  className: "chakra-textarea",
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
    paddingY: "2",
    minHeight: "20",
    lineHeight: "short",
    verticalAlign: "top",
  },
  variants: {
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
          borderColor: "#E53E3E",
          boxShadow: "0 0 0 1px #E53E3E",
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
          borderColor: "#3182ce",
          boxShadow: "0 0 0 1px #3182ce",
        },
        borderRadius: "4px",
        _focus: {
          borderColor: "#fff",
          boxShadow: "0 0 3px 3px #E42B20",
        },
      },
    },
  },
  defaultVariants: { variant: "outline" },
});
