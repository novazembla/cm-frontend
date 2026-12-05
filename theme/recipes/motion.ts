// How a panel opens and closes: the height in 0.3 s (0.2 s when closing) and the fade a little longer, the timings Chakra UI 2
// used. The animations run once the page has marked itself (`data-animations` on <html>, see pages/_app.tsx): the library
// keeps a closing panel in place until its animation has ended, so it must only be asked to animate where one can end.
export const panelMotion = {
  animationTimingFunction: "ease",
  "html[data-animations] &": {
    _open: {
      animationName: "expand-height, fade-in",
      animationDuration: "0.3s, 0.4s",
      "&[data-has-collapsed-size]": {
        animationName: "expand-height",
      },
    },
    _closed: {
      animationName: "collapse-height, fade-out",
      animationDuration: "0.2s, 0.3s",
      "&[data-has-collapsed-size]": {
        animationName: "collapse-height",
      },
    },
  },
} as const;
