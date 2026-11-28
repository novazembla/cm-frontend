import { globalSizes } from "./tokens";

// The page's global styles, in the order they used to load:
// 0. the site's own global classes (once a Sass file, loaded before everything else),
// 1. the Chakra UI 2 CSS reset (and the viewport height variable),
// 2. its default global styles,
// 3. our own rules.
// There is no cascade layer and no library reset any more (theme/system.ts), so later rules win by position and specificity,
// exactly as before.

const RED_FILTER =
  "invert(18%) sepia(82%) saturate(4434%) hue-rotate(355deg) brightness(96%) contrast(85%)";
const DARK_FILTER =
  "invert(13%) sepia(17%) saturate(7488%) hue-rotate(306deg) brightness(99%) contrast(106%)";

const clampLines = (lines: string) => ({
  overflow: "hidden",
  textOverflow: "ellipsis",
  MozBoxOrient: "vertical",
  display: "-webkit-box",
  WebkitLineClamp: lines,
  WebkitBoxOrient: "vertical",
});

export const globalCss = {
  // 0. the site's own global classes, first: they used to be a separate stylesheet that loaded before every style below
  ":root": { "--vh": "1vh" },
  ".with-ellipsis": {
    display: "inline-block",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "100%",
  },
  // the link of a link box stretches over the whole box; the stretched area has to lie above the box's content
  ".linkOverlay::before": { zIndex: "1 !important" },
  ".clampTwoLines": clampLines("2"),
  ".clampThreeLines": clampLines("3"),
  ".clampFourLines": clampLines("4"),
  ".maplibregl-popup .maplibregl-popup-tip": { display: "none" },
  ".maplibregl-popup .maplibregl-popup-content": {
    background: "transparent",
    overflow: "hidden",
    padding: "0",
    margin: "0",
  },
  ".popup": {
    height: "112px",
    width: "200px",
    border: "1.5px solid",
    borderRadius: "10px",
    padding: "6px 8px",
    backdropFilter: "blur(20px)",
    backgroundBlendMode: "lighten",
    bg: "blur.white",
    fontFamily: "Berlin Type, Helvetica, Arial, sans-serif",
    fontSize: "13px",
    lineHeight: "17px",
    letterSpacing: "1.8px",
    textTransform: "uppercase",
    cursor: "pointer",
    opacity: "0",
    transition: "opacity 0.25s",
  },
  ".popup.fadeIn": { opacity: "1" },
  ".popup.fadeIn.fadeOut": { opacity: "0 !important" },
  ".popup .title": { height: "54px" },
  ".popup .title.hasDate": { height: "34px" },
  // a date range has to fit the popup's width in one line
  ".popup .date": {
    height: "20px",
    fontSize: "11px",
    letterSpacing: "0.8px",
    whiteSpace: "nowrap",
    overflow: "hidden",
  },
  ".popup .row, .popup .row-space-between": {
    display: "flex",
    justifyContent: "flex-end",
    height: "37px",
    paddingRight: "5px",
    alignItems: "flex-end",
    flexDirection: "row",
    width: "100%",
  },
  ".popup .row.row-space-between, .popup .row-space-between.row-space-between":
    {
      justifyContent: "space-between",
    },
  ".popup .row.row-space-between .arrow, .popup .row-space-between.row-space-between .arrow":
    {
      marginBottom: "5px",
    },
  ".popup.mouse": { height: "70px" },
  ".popup.mouse .row, .popup.mouse .row-space-between": { display: "none" },
  ".popup .arrow": {
    display: "inline-block",
    overflow: "hidden",
    textIndent: "100px",
    fontSize: "0",
    whiteSpace: "nowrap",
    width: "30px",
    height: "17px",
    flexShrink: "0",
    backgroundPosition: "center center",
    backgroundRepeat: "no-repeat",
    backgroundSize: "contain",
    filter: RED_FILTER,
    backgroundImage:
      'url("data:image/svg+xml;base64,PHN2ZyB2ZXJzaW9uPSIxLjEiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeD0iMHB4IiB5PSIwcHgiCgkgdmlld0JveD0iMCAwIDI3IDE0Ij4KPHN0eWxlIHR5cGU9InRleHQvY3NzIj4KCS5zdDB7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoxLjU7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7c3Ryb2tlLWxpbmVqb2luOnJvdW5kO30KCS5zdDF7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoxLjU7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7fQo8L3N0eWxlPgo8ZyB0cmFuc2Zvcm09InRyYW5zbGF0ZSgwLjc1IDEuMDU2KSI+Cgk8cGF0aCBjbGFzcz0ic3QwIiBkPSJNMC4xLDUuOWgyNS40Ii8+Cgk8bGluZSBjbGFzcz0ic3QxIiB4MT0iMjAuNSIgeTE9Ii0wLjEiIHgyPSIyNS41IiB5Mj0iNS45Ii8+Cgk8cGF0aCBjbGFzcz0ic3QxIiBkPSJNMjAuNSwxMS45bDUtNiIvPgo8L2c+Cjwvc3ZnPgo=")',
  },
  ".popup .arrow:hover": { filter: DARK_FILTER },
  ".popup .close": {
    marginLeft: "1px",
    marginTop: "1px",
    overflow: "hidden",
    textIndent: "100px",
    fontSize: "0",
    whiteSpace: "nowrap",
    display: "inline-block",
    width: "30px",
    height: "30px",
    flexShrink: "0",
    backgroundPosition: "center center",
    backgroundRepeat: "no-repeat",
    backgroundSize: "175%",
    backgroundImage:
      'url("data:image/svg+xml;base64,PHN2ZyB2ZXJzaW9uPSIxLjEiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyIgeD0iMHB4IiB5PSIwcHgiCgkgdmlld0JveD0iMCAwIDU1IDU1IiB4bWw6c3BhY2U9InByZXNlcnZlIj4KPHN0eWxlIHR5cGU9InRleHQvY3NzIj4KCS5zdDB7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO30KCS5zdDF7ZmlsbDpub25lO3N0cm9rZTojMDAwMDAwO3N0cm9rZS13aWR0aDoxLjU7c3Ryb2tlLWxpbmVjYXA6cm91bmQ7fQo8L3N0eWxlPgo8ZyBpZD0iWCIgdHJhbnNmb3JtPSJ0cmFuc2xhdGUoMS4wNjEgMS4wNjEpIj4KCTxsaW5lIGNsYXNzPSJzdDEiIHgxPSIzNS4yIiB5MT0iMTcuOSIgeDI9IjE3LjUiIHkyPSIzNS42Ii8+Cgk8bGluZSBjbGFzcz0ic3QxIiB4MT0iMzUuMiIgeTE9IjM1LjYiIHgyPSIxNy41IiB5Mj0iMTcuOSIvPgo8L2c+Cjwvc3ZnPgo=")',
    filter: RED_FILTER,
  },
  ".aspect": {
    position: "relative",
    width: "100%",
    height: "0",
    paddingBottom: "66%",
  },
  ".aspect .ratio": {
    position: "absolute",
    height: "100%",
    width: "100%",
    top: "0",
    left: "0",
  },
  ".aspect .ratio div, .aspect .ratio img, .aspect .ratio picture": {
    display: "block",
    width: "100%",
    height: "100%",
  },
  ".svg": { filter: RED_FILTER, transition: "filter 0.3s" },
  ".svg.black": { filter: "none" },
  ".svg-dark": { filter: DARK_FILTER },
  ".imgHover img": { transition: "opacity 0.3s" },
  ".imgHover img:hover": { opacity: "0.5" },
  ".svgHover:hover .svg": { filter: DARK_FILTER },
  ".svgHover:hover .svg.black": { filter: "invert(33%)" },
  ".svgHoverRI": { filter: RED_FILTER, transition: "filter 0.3s" },
  ".svgHoverRI.active": { filter: "none !important" },
  ".svgHoverRI:hover": { filter: DARK_FILTER },
  ".spider-leg-container": {
    width: "1px",
    height: "1px",
    willChange: "transform",
    opacity: "0",
    transition: "opacity 0.125s",
  },
  ".spider-leg-container.fadeIn": { opacity: "1" },
  ".spider-leg-container.fadeIn.fadeOut": { opacity: "0 !important" },
  ".spider-leg-container:hover": { cursor: "pointer" },
  ".spider-leg-container .spider-leg-pin.default-spider-pin": {
    position: "relative",
    width: "32px",
    height: "32px",
    borderRadius: "32px",
    transform: "translateY(-16px) translateX(-16px)",
  },
  ".userlocation .dot": {
    border: "2px solid #333",
    backgroundColor: "#fff",
    height: "44px",
    width: "44px",
    borderRadius: "44px",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
  },
  ".userlocation .dotdot": {
    backgroundColor: "#333",
    height: "32px",
    width: "32px",
    borderRadius: "34px",
  },
  ".skipToContent": {
    position: "fixed",
    left: "7px",
    top: "7px",
    zIndex: "10003",
    backgroundColor: "#fff",
    fontWeight: "bold",
    textTransform: "uppercase",
    textDecoration: "none",
    transition: "none",
    opacity: "0",
    pointerEvents: "none",
    padding: "15px",
    "@media screen and (min-width: 72em)": { left: "17px", top: "12px" },
  },
  ".tabbed .skipToContent:focus": { opacity: "1", outlineOffset: "0px" },
  ".tabbed .tabbedFocus:focus": {
    outlineColor: "#e42b20",
    outlineStyle: "solid",
    outlineWidth: "2px",
    outlineOffset: "5px",
  },
  ".tabbedVisible": { border: "orchid 1px solid", opacity: "0" },
  ".tabbed .tabbedVisible:focus": {
    outlineColor: "#e42b20",
    outlineStyle: "solid",
    outlineWidth: "2px",
    outlineOffset: "5px",
    opacity: "1",
  },
  ".cardContainer": {
    scrollSnapAlign: "start",
    paddingLeft: "20px",
    "@media screen and (min-width: 45em)": {
      paddingLeft: "0px",
      paddingRight: "20px",
    },
  },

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
  ':where([type="checkbox"], [type="radio"])': {
    boxSizing: "border-box",
    padding: "0",
  },
  'input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button':
    {
      WebkitAppearance: "none !important",
    },
  'input[type="number"]': { MozAppearance: "textfield" },
  'input[type="search"]': {
    WebkitAppearance: "textfield",
    outlineOffset: "-2px",
  },
  'input[type="search"]::-webkit-search-decoration': {
    WebkitAppearance: "none !important",
  },
  "::-webkit-file-upload-button": {
    WebkitAppearance: "button",
    font: "inherit",
  },
  details: { display: "block" },
  summary: { display: "list-item" },
  template: { display: "none" },
  "[hidden]": { display: "none !important" },
  ":where(blockquote, dl, dd, h1, h2, h3, h4, h5, h6, hr, figure, p, pre)": {
    margin: "0",
  },
  button: { background: "transparent", padding: "0" },
  ":where(ol, ul)": { margin: "0", padding: "0" },
  ':where(button, [role="button"])': { cursor: "pointer" },
  "button::-moz-focus-inner": { border: "0 !important" },
  table: { borderCollapse: "collapse" },
  ":where(h1, h2, h3, h4, h5, h6)": {
    fontSize: "inherit",
    fontWeight: "inherit",
  },
  ":where(img, svg, video, canvas, audio, iframe, embed, object)": {
    display: "block",
  },
  ":where(img, video)": { maxWidth: "100%", height: "auto" },
  "[data-js-focus-visible] :focus:not([data-focus-visible-added]):not([data-focus-visible-disabled])":
    {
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
  ".translationMissing": {
    color: "#999",
  },
  ".tabbed a:focus": {
    outline: "solid 2px #E42B20",
    outlineOffset: "5px",
  },
};
