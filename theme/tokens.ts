// The theme's values as plain data (no imports, no functions). Responsive values are objects keyed by breakpoint.

export type BreakpointKey = "base" | "sm" | "md" | "lg" | "xl" | "2xl";
export type Responsive = Partial<Record<BreakpointKey, string>>;
export type StyleTokens = {
  [property: string]: string | Responsive | StyleTokens;
};

export const breakpoints: Record<Exclude<BreakpointKey, "base">, string> = {
  // 16px default font size * ...em
  sm: "21em", // ~360px
  md: "45em", // ~720px
  lg: "62em", // ~992px
  xl: "75em", // 1200px - aka "Desktop"
  "2xl": "120em", // ~1920px - aka "Screen"
};

export const fonts = {
  heading: "Berlin Type",
  body: "Berlin Type",
};

export const colors = {
  blur: {
    gray: "rgba(180,180,180,0.95)",
    blurredGray: "rgba(180,180,180,0.65)",
    white: "rgba(255, 255, 255, 0.95)",
    blurredWhite: "rgba(255,255,255,0.75)",
  },
  cm: {
    bgFooter: "#ddd",
    text: "#333",
    accentDark: "#660D36",
    // from black to accentDark: filter: invert(13%) sepia(17%) saturate(7488%) hue-rotate(306deg) brightness(99%) contrast(106%);
    accentLight: "#E42B20",
    // from black to accentLight: filter: invert(18%) sepia(82%) saturate(4434%) hue-rotate(355deg) brightness(96%) contrast(85%);

    50: "#ffe5e4",
    100: "#fcbcb9",
    200: "#f3928c",
    300: "#ed675f",
    400: "#e63c32",
    500: "#cd2319",
    600: "#a01a12",
    700: "#73100c",
    800: "#470805",
    900: "#1f0000",
  },
};

export const shadows = {
  xs: "0 0 0 1px rgba(0, 0, 0, 0.05)",
  sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
  base: "0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)",
  md: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)",
  xl: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
  xxl: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
  "2xl": "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
  outline: "0 0 0 2px rgba(228, 43, 32, 0.5)",
  "button-wine": "0 0 0 3px rgba(178, 72, 187, 0.6)",
  inner: "inset 0 2px 4px 0 rgba(0,0,0,0.06)",
  none: "none",
  "dark-lg":
    "rgba(0, 0, 0, 0.1) 0px 0px 0px 1px, rgba(0, 0, 0, 0.2) 0px 5px 10px, rgba(0, 0, 0, 0.4) 0px 15px 40px",
};

// The fade of the side panels and of the toolbar buttons (the ease-in-out of the animation library the site used before).
export const durations = {
  fade: "0.3s",
};

export const easings = {
  fade: "cubic-bezier(0.455, 0.03, 0.515, 0.955)",
  // The ease-in-out of the animation library the drawer used (2p² up to the middle, then mirrored), as 21 points: a
  // cubic bezier misses it by up to 2 %, which is 13 px on the widest drawer.
  "quad-in-out":
    "linear(0, 0.005, 0.02, 0.045, 0.08, 0.125, 0.18, 0.245, 0.32, 0.405, 0.5, 0.595, 0.68, 0.755, 0.82, 0.875, 0.92, 0.955, 0.98, 0.995, 1)",
};

export const radii = {
  none: "0",
  sm: "0.125rem",
  base: "0.25rem",
  md: "0.25rem", // 0.375rem
  // pinned: the library's default has the same value, and the theme must not depend on it
  lg: "0.5rem",
  xl: "0.5rem",
  xxl: "0.75rem",
  "2xl": "1rem",
  "3xl": "1.5rem",
  full: "9999px",
};

export const layerStyles = {
  headingPullOutShort: {
    transform: {
      // base: "translateX(-10px)",
      // sm: "translateX(-10px)",
      md: "translateX(-25px)",
      "2xl": "translateX(-35px)",
    },
  },
  headingPullOut: {
    transform: {
      // base: "translateX(-10px)",
      // sm: "translateX(-10px)",
      md: "translateX(-35px)",
      "2xl": "translateX(-45px)",
    },
  },
  lightGray: {
    bg: "blur.gray",
  },
  white: {
    bg: "blur.white",
  },
  // Firefox (the only engine that knows -moz-appearance) gets the nearly opaque colours
  blurredLightGray: {
    bg: "blur.blurredGray",
    backdropFilter: "blur(20px)",
    backgroundBlendMode: "lighten",
    backgroundAttachment: "fixed",
    "@supports (-moz-appearance: none)": {
      bg: "blur.gray",
    },
  },
  blurredWhite: {
    bg: "blur.blurredWhite",
    backdropFilter: "blur(20px)",
    backgroundBlendMode: "lighten",
    backgroundAttachment: "fixed",
    "@supports (-moz-appearance: none)": {
      bg: "blur.white",
    },
  },
  pageContainerWhite: {
    bg: "white",
    // borderRadius: "lg",
    shadow: "xl",
    p: { base: "20px", md: "45px", "2xl": "55px" },
  },
  page: {
    pt: { base: "7px", md: "17px" },
    px: { base: "20px", md: "45px", "2xl": "55px" },
    pb: { base: "20px", md: "45px", "2xl": "55px" },
  },
  pageBg: {
    bg: "linear-gradient(180deg, rgba(252,210,207,1) 0%, rgba(252,230,230,1) 300px, rgba(252,242,242,1) 100%)",
    backgroundAttachment: "fixed",
  },
} satisfies Record<string, StyleTokens>;

export const textStyles = {
  navigation: {
    fontSize: { base: "17px", md: "16px", xl: "16px" },
    lineHeight: { base: "17px", md: "16px", xl: "16px" },
    letterSpacing: { base: "1.7px", md: "1.7px", xl: "1.7px" },
  },
  headline: {
    fontSize: { base: "22px", md: "26px", xl: "26px" },
    lineHeight: { base: "25px", md: "30px", xl: "30px" },
  },
  larger: {
    fontSize: { base: "18px", md: "22px", xl: "22px" },
    lineHeight: { base: "22px", md: "27px", xl: "27px" },
  },
  finePrint: {
    fontSize: { base: "10px", md: "12px", xl: "12px" },
    lineHeight: { base: "15px", md: "18px", xl: "18px" },
  },
  formOptions: {
    fontSize: { base: "15px", md: "17px", xl: "17px" },
    lineHeight: { base: "19px", md: "21px", xl: "21px" },
  },
  categories: {
    fontSize: { base: "13px", md: "14px", xl: "14px" },
    lineHeight: { base: "17px", md: "17px", xl: "17px" },
    letterSpacing: { base: "1.8px", md: "1.8px", xl: "1.8px" },
  },
  calendar: {
    fontSize: { base: "13px", md: "17px" },
    lineHeight: { base: "13px", md: "17px" },
  },
  categoriesHighlight: {
    fontSize: { base: "13px", md: "16px", xl: "16px" },
    lineHeight: { base: "17px", md: "22px", xl: "22px" },
    letterSpacing: { base: "1.8px", md: "1.8px", xl: "1.8px" },
    textTransform: "uppercase",
  },
  card: {
    fontSize: { base: "16px", md: "20px", xl: "20px" },
    lineHeight: { base: "20px", md: "26px", xl: "26px" },
  },
  logo: {
    fontWeight: "bold",
    fontSize: { base: "20px", sm: "22px", md: "26px", xl: "26px" },
    lineHeight: { base: "25px", md: "30px", xl: "30px" },
  },
} satisfies Record<string, StyleTokens>;

/** Responsive sizes of the global rules, keyed by the rule's selector (the keys of v2 `styles.global` and v3 `globalCss`). */
export const globalSizes = {
  body: {
    fontSize: { sm: "18px", md: "20px", xl: "20px" },
    lineHeight: { sm: "22px", md: "26px", xl: "26px" },
  },
  h1: {
    fontSize: { sm: "22px", md: "26px", xl: "26px" },
    lineHeight: { sm: "25px", md: "30px", xl: "30px" },
  },
  "h2, h3, h4, h5, h6": {
    fontSize: { base: "18px", md: "22px", xl: "22px" },
    lineHeight: { base: "22px", md: "27px", xl: "27px" },
  },
  "h1.highlight,h2.highlight,h3.highlight,.highlight": {
    fontSize: {
      base: "13px !important",
      md: "18px !important",
      xl: "18px !important",
    },
    lineHeight: {
      base: "17px !important",
      md: "22px !important",
      xl: "22px !important",
    },
    letterSpacing: {
      base: "1.8px !important",
      md: "1.8px !important",
      xl: "1.8px !important",
    },
  },
} satisfies Record<string, StyleTokens>;
