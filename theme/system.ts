import {
  createSystem,
  defaultBaseConfig,
  defineConfig,
} from "@chakra-ui/react";
import { foundations, transitionProperty } from "./foundations";
import { globalCss } from "./global-css";
import { recipes, slotRecipes } from "./recipes";
import * as tokens from "./tokens";

type Leaf = string | number;
type Tree = { [key: string]: Leaf | Tree };
type TokenTree = { [key: string]: { value: Leaf } | TokenTree };

/** Every leaf of a plain value tree becomes a token `{ value }`; nested keys stay nested (`cm.accentDark` is `cm: { accentDark }`). */
const toTokens = (tree: Tree): TokenTree =>
  Object.fromEntries(
    Object.entries(tree).map(([key, value]) => [
      key,
      typeof value === "object" ? toTokens(value) : { value },
    ])
  );

/** Named styles (text styles, layer styles): the whole object is the value. */
const toCompositions = (styles: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(styles).map(([name, value]) => [name, { value }])
  ) as Record<string, { value: Record<string, unknown> }>;

// The site keeps the look Chakra UI 2 gave it, so the system starts from the base configuration (conditions and utilities
// only): no colour, size, recipe or global style of Chakra UI 3 can reach the page. Every token below is a Chakra UI 2
// default (theme/foundations.ts) or ours (theme/tokens.ts).
const config = defineConfig({
  // the reset is part of the global styles (theme/global-css.ts)
  preflight: false,
  // no cascade layers: the order of the rules and their specificity decide, as before
  disableLayers: true,
  cssVarsPrefix: "chakra",
  conditions: {
    // Chakra UI 2 meaning: also matches disabled elements, and no hover media query
    hover: "&:hover, &[data-hover]",
    active: "&:active, &[data-active]",
  },
  utilities: {
    transitionProperty: {
      values: transitionProperty,
    },
  },
  globalCss,
  theme: {
    breakpoints: tokens.breakpoints,
    tokens: toTokens({
      ...(foundations as unknown as Tree),
      colors: { ...foundations.colors, ...tokens.colors } as unknown as Tree,
      fonts: { ...foundations.fonts, ...tokens.fonts },
      shadows: { ...foundations.shadows, ...tokens.shadows },
      radii: tokens.radii,
      durations: { ...foundations.durations, ...tokens.durations },
      easings: { ...foundations.easings, ...tokens.easings },
    }),
    keyframes: {
      "loading-bar-cross": {
        "0%": { width: "0%", left: "0px", right: "auto" },
        "49.99%": { width: "100%", left: "0px", right: "auto" },
        "50%": { width: "100%", left: "auto", right: "0px" },
        "99.99%": { width: "0%", left: "auto", right: "0px" },
      },
      "expand-height": {
        from: { height: "var(--collapsed-height, 0)" },
        to: { height: "var(--height)" },
      },
      "collapse-height": {
        from: { height: "var(--height)" },
        to: { height: "var(--collapsed-height, 0)" },
      },
      "fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
      "fade-out": { from: { opacity: 1 }, to: { opacity: 0 } },
    },
    textStyles: toCompositions(tokens.textStyles),
    layerStyles: toCompositions(tokens.layerStyles),
    recipes,
    slotRecipes,
  },
});

export const system = createSystem(defaultBaseConfig, config);
