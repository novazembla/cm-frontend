import {
  extendTheme,
  withDefaultVariant,
  withDefaultSize,
  withDefaultColorScheme,
} from "@chakra-ui/react";
import { createBreakpoints } from "@chakra-ui/theme-tools";
import { components } from "./components";

import { chakraToBreakpointArray } from "./helpers";
import {
  breakpoints,
  colors,
  fonts,
  globalSizes,
  layerStyles,
  radii,
  shadows,
  textStyles,
  type StyleTokens,
} from "./tokens";

// v2 theme values take positional arrays; the tokens hold breakpoint objects
const toV2Style = (style: StyleTokens) =>
  Object.fromEntries(
    Object.entries(style).map(([k, v]) => [k, typeof v === "string" ? v : chakraToBreakpointArray(v)]),
  );

// https://smart-swatch.netlify.app/#b248bb
// https://codepen.io/sosuke/pen/Pjoqqp

const themeConfig = {
  initialColorMode: "light",
  useSystemColorMode: false,
  fonts,
  components,
  breakpoints,
  styles: {
    global: {
      "html, body": {
        color: "#333",
        margin: 0,
        padding: 0,
        height: "100%",
      },
      "select, option":
        "font-family: Berlin Type, Helvetica, Arial, sans-serif;",
      "#root": {
        height: "100%",
      },
      ".motionDragContainer": {
        _active: {
          cursor: "grabbing !important",
        },
      },
      body: {
        bg: "#fff",
        ...toV2Style(globalSizes.body),
      },
      "h1": {
        fontWeight: "bold",
        margin: "0 0 0.6em 0",
        ...toV2Style(globalSizes.h1),

        "&:last-child": {
          mb: "0",
        },
      },

      "h2, h3, h4, h5, h6": {
        fontWeight: "bold",
        margin: "0 0 0.4em 0",
        ...toV2Style(globalSizes["h2, h3, h4, h5, h6"]),
        "&:last-child": {
          mb: "0",
        },
      },
      "p + h2, p + h3, p + h4, p + h5, p + h6": {
        mt: "1.5em",
      },
      "h1.highlight,h2.highlight,h3.highlight,.highlight": {
        ...toV2Style(globalSizes["h1.highlight,h2.highlight,h3.highlight,.highlight"]),
        textTransform: "uppercase",
        fontWeight: "bold",
      },
      "ul, ol": {
        margin: "0 0 0.6em 1.25em",
        li: {
          paddingLeft: "0.2em",
          mb: "1",
          "&:last-child": {
            mb: "0",
          },
        },
        "&:last-child": {
          mb: "0",
        },
      },
      a: {
        transitionProperty: "common",
        transitionDuration: "fast",
        cursor: "pointer",
        textDecoration: "underline",
        textDecorationColor: "cm.accentLight",
        textUnderlineOffset: "0.2em",
        textDecorationThickness: "0.5px",
        outline: "none",
        _hover: {
          color: "cm.accentDark",
          textDecorationColor: "cm.accentDark",
        },
        transition: "all 0.3s !important",
        "&.active": {
          fontWeight: "bold",
          color: "cm.accentDark",
          textDecorationColor: "cm.accentDark",
        },
      },
      "p a": {
        textDecoration: "underline",
        textDecorationColor: "cm.accentLight",
        _hover: {
          color: "cm.accentDark",
          textDecorationColor: "cm.accentDark",
        },
      },
      "#__next": {
        textDecoration: "underline",
      },
      p: {
        mb: "0.6em",
        "&:last-child": {
          mb: "0",
        },
      },
      "p + p > button": {
        mt: 2,
      },
      ".chakra-linkbox__overlay::before": {
        zIndex: "1 !important",
      },
      ".translationMissing": {
        color: "#999"
      },
      ".tabbed a:focus": {
        outline: "solid 2px #E42B20",
        outlineOffset: "5px"
      },
    },
  },
  colors,
  shadows,
  radii,
  layerStyles: { ...layerStyles, page: toV2Style(layerStyles.page) },
  textStyles: Object.fromEntries(
    Object.entries(textStyles).map(([name, style]) => [name, toV2Style(style)]),
  ),
};

const defaultPropsForFormComponentents = (components: string[]): object => {
  return {
    components: components.reduce((options, key) => {
      return {
        ...options,
        [key]: {
          defaultProps: {
            focusBorderColor: "cm.accentDark",
            errorBorderColor: "red.400",
          },
        },
      };
    }, {}),
  };
};

export const chakraTheme = extendTheme(
  themeConfig,

  defaultPropsForFormComponentents([
    "Input",
    "Select",
    "Button",
    "NumberInput",
    "PinInput",
  ]),

  withDefaultColorScheme({
    colorScheme: "cm",
    components: ["Button", "Badge", "Checkbox", "Switch", "Radio"],
  }),
  withDefaultVariant({
    variant: "solid",
    components: ["Button", "IconButton"],
  }),
  withDefaultVariant({
    variant: "outline",
    components: ["Input", "NumberInput", "PinInput",  "Textarea"],
  }),
  withDefaultSize({
    size: "md",
    components: ["Input", "NumberInput",  "Textarea", "PinInput", "Button", "Select"],
  })
);

export default chakraTheme;
