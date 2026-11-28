import { defineRecipe } from "@chakra-ui/react";

// The Chakra UI 2 button as it rendered: the library's own styles, merged with ours, with the colour scheme resolved.
// `size` is listed before `variant`, so the variant wins over the size as it did.
export const buttonRecipe = defineRecipe({
  className: "chakra-button",
  base: {
    display: "inline-flex",
    appearance: "none",
    alignItems: "center",
    justifyContent: "center",
    userSelect: "none",
    position: "relative",
    whiteSpace: "nowrap",
    verticalAlign: "middle",
    outline: "2px solid transparent",
    outlineOffset: "2px",
    lineHeight: "1.2",
    borderRadius: "0",
    fontWeight: "semibold",
    transitionProperty: "common",
    transitionDuration: "normal",
    _focusVisible: {
      boxShadow: "outline",
    },
    _disabled: {
      opacity: 0.4,
      cursor: "not-allowed",
      boxShadow: "none",
      _hover: {
        color: "white",
      },
    },
    _hover: {
      _disabled: {
        bg: "initial",
      },
      color: "white",
    },
    textDecoration: "none !important",
  },
  variants: {
    size: {
      sm: {
        h: "8",
        minW: "8",
        fontSize: "sm",
        px: "3",
      },
      md: {
        h: "10",
        minW: "10",
        fontSize: "md",
        px: "4",
      },
    },
    variant: {
      solid: {
        bg: "white",
        color: "white",
        _hover: {
          bg: "white",
          _disabled: {
            bg: "cm.500",
          },
        },
        _active: {
          bg: "cm.700",
        },
        border: "none",
        _focus: {
          bg: "white",
          shadow: "0 0px 3px 1px #E42B20",
        },
      },
      outline: {
        border: "1px solid",
        borderColor: "cm.accentLight",
        color: "cm.accentLight",
        bg: "white",
        _hover: {
          bg: "white",
          shadow: "0 0px 3px 1px #E42B20",
          color: "cm.accentLight",
        },
        _active: {
          bg: "cm.accentLight",
          shadow: "0 0px 3px 1px #E42B20",
          color: "white",
          "& .svg": {
            filter: "invert(100%)",
          },
        },
        fontWeight: "bold",
        _focus: {
          shadow: "0 0px 3px 1px #E42B20",
          bg: "white",
          color: "cm.accentLight",
        },
        _disabled: {
          "&:hover": {
            shadow: "none",
            bg: "white !important",
            color: "cm.accentLight",
          },
        },
      },
      ghost: {
        color: "cm.accentLight",
        bg: "white",
        _hover: {
          bg: "white",
          shadow: "0 0px 3px 1px #E42B20",
          color: "cm.accentLight",
        },
        _active: {
          bg: "cm.accentLight",
          shadow: "0 0px 3px 1px #E42B20",
          color: "#fff",
          "& .svg": {
            filter: "invert(100%)",
          },
        },
        border: "1px solid",
        borderColor: "cm.accentLight",
        borderRadius: "20px",
        transition: "all 0.3s",
        _focus: {
          shadow: "0 0px 3px 1px #E42B20",
          bg: "white",
        },
        _disabled: {
          "&:hover": {
            shadow: "none",
            color: "cm.accentLight",
          },
        },
      },
    },
  },
  defaultVariants: { size: "md", variant: "solid" },
});
