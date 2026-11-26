import { globalSizes } from "./tokens";

// The page's global styles, in the order Chakra UI 2 emitted them:
// 1. its CSS reset (and the viewport height variable),
// 2. its default global styles,
// 3. our own rules.
// There is no cascade layer and no library reset any more (theme/system.ts), so later rules win by position and specificity,
// exactly as before.

export const globalCss = {
  // 1. the library's CSS reset
  html: {
    // Chakra UI 2 marked the page as light on its <html> element when it started
    colorScheme: "light",
    lineHeight: "1.5",
    WebkitTextSizeAdjust: "100%",
    fontFamily: "system-ui, sans-serif",
    WebkitFontSmoothing: "antialiased",
    textRendering: "optimizeLegibility",
    MozOsxFontSmoothing: "grayscale",
    touchAction: "manipulation",
  },
  // also the library's default body style and our font sizes (one rule: nothing else sets these properties)
  body: {
    position: "relative",
    minHeight: "100%",
    margin: "0",
    fontFeatureSettings: '"kern"',
    fontFamily: "body",
    color: "gray.800",
    bg: "#fff",
    transitionProperty: "background-color",
    transitionDuration: "normal",
    ...globalSizes.body,
  },
  ":where(*, *::before, *::after)": {
    borderWidth: "0",
    borderStyle: "solid",
    boxSizing: "border-box",
    wordWrap: "break-word",
  },
  main: { display: "block" },
  hr: {
    borderTopWidth: "1px",
    boxSizing: "content-box",
    height: "0",
    overflow: "visible",
  },
  ":where(pre, code, kbd, samp)": {
    fontFamily: "SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "1em",
  },
  "abbr[title]": { borderBottom: "none", textDecoration: "underline dotted" },
  ":where(b, strong)": { fontWeight: "bold" },
  small: { fontSize: "80%" },
  ":where(sub, sup)": {
    fontSize: "75%",
    lineHeight: "0",
    position: "relative",
    verticalAlign: "baseline",
  },
  sub: { bottom: "-0.25em" },
  sup: { top: "-0.5em" },
  img: { borderStyle: "none" },
  // the reset's two rules for form elements in one (the second one's line-height, padding and colour win)
  ":where(button, input, optgroup, select, textarea)": {
    fontFamily: "inherit",
    fontSize: "100%",
    lineHeight: "inherit",
    margin: "0",
    padding: "0",
    color: "inherit",
  },
  ":where(button, input)": { overflow: "visible" },
  ":where(button, select)": { textTransform: "none" },
  fieldset: { padding: "0", margin: "0" },
  legend: {
    boxSizing: "border-box",
    color: "inherit",
    display: "table",
    maxWidth: "100%",
    padding: "0",
    whiteSpace: "normal",
  },
  progress: { verticalAlign: "baseline" },
  textarea: { overflow: "auto", resize: "vertical" },
  ':where([type="checkbox"], [type="radio"])': { boxSizing: "border-box", padding: "0" },
  'input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button': {
    WebkitAppearance: "none !important",
  },
  'input[type="number"]': { MozAppearance: "textfield" },
  'input[type="search"]': { WebkitAppearance: "textfield", outlineOffset: "-2px" },
  'input[type="search"]::-webkit-search-decoration': { WebkitAppearance: "none !important" },
  "::-webkit-file-upload-button": { WebkitAppearance: "button", font: "inherit" },
  details: { display: "block" },
  summary: { display: "list-item" },
  template: { display: "none" },
  "[hidden]": { display: "none !important" },
  ":where(blockquote, dl, dd, h1, h2, h3, h4, h5, h6, hr, figure, p, pre)": { margin: "0" },
  button: { background: "transparent", padding: "0" },
  ":where(ol, ul)": { margin: "0", padding: "0" },
  ':where(button, [role="button"])': { cursor: "pointer" },
  "button::-moz-focus-inner": { border: "0 !important" },
  table: { borderCollapse: "collapse" },
  ":where(h1, h2, h3, h4, h5, h6)": { fontSize: "inherit", fontWeight: "inherit" },
  ":where(img, svg, video, canvas, audio, iframe, embed, object)": { display: "block" },
  ":where(img, video)": { maxWidth: "100%", height: "auto" },
  "[data-js-focus-visible] :focus:not([data-focus-visible-added]):not([data-focus-visible-disabled])": {
    outline: "none",
    boxShadow: "none",
  },
  "select::-ms-expand": { display: "none" },
  ":root, :host": { "--chakra-vh": "100vh" },
  "@supports (height: -webkit-fill-available)": {
    ":root, :host": { "--chakra-vh": "-webkit-fill-available" },
  },
  "@supports (height: -moz-fill-available)": {
    ":root, :host": { "--chakra-vh": "-moz-fill-available" },
  },
  "@supports (height: 100dvh)": {
    ":root, :host": { "--chakra-vh": "100dvh" },
  },

  // 2. the library's default global styles
  "*::placeholder": { color: "gray.500" },
  "*, *::before, *::after": { borderColor: "gray.200" },

  // 3. ours
  "html, body": {
    color: "#333",
    margin: 0,
    padding: 0,
    height: "100%",
  },
  ".motionDragContainer": {
    _active: {
      cursor: "grabbing !important",
    },
  },
  h1: {
    fontWeight: "bold",
    margin: "0 0 0.6em 0",
    ...globalSizes.h1,

    "&:last-child": {
      mb: "0",
    },
  },
  "h2, h3, h4, h5, h6": {
    fontWeight: "bold",
    margin: "0 0 0.4em 0",
    ...globalSizes["h2, h3, h4, h5, h6"],
    "&:last-child": {
      mb: "0",
    },
  },
  "p + h2, p + h3, p + h4, p + h5, p + h6": {
    mt: "1.5em",
  },
  "h1.highlight,h2.highlight,h3.highlight,.highlight": {
    ...globalSizes["h1.highlight,h2.highlight,h3.highlight,.highlight"],
    textTransform: "uppercase",
    fontWeight: "bold",
  },
  "ul, ol": {
    margin: "0 0 0.6em 1.25em",
    "& li": {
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
    backgroundColor: "transparent",
    color: "inherit",
    cursor: "pointer",
    textDecoration: "underline",
    textDecorationColor: "cm.accentLight",
    textUnderlineOffset: "0.2em",
    textDecorationThickness: "0.5px",
    // Chakra UI 2 turned `outline: none` into an invisible but present outline
    outline: "2px solid transparent",
    outlineOffset: "2px",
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
  // the map popup's background; the rest of its style is in styles/globals.scss
  ".popup": {
    bg: "blur.white",
  },
  ".translationMissing": {
    color: "#999",
  },
  ".tabbed a:focus": {
    outline: "solid 2px #E42B20",
    outlineOffset: "5px",
  },
};
