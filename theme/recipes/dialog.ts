import { defineSlotRecipe } from "@chakra-ui/react";

// The dialog (the export of an event's dates): a sheet over the page, full screen on a phone. It sits above the header and the
// phone's bottom bar. It fades in and out as the side panels do, once the page has marked itself (`data-animations` on <html>, see
// theme/recipes/motion.ts).
export const dialogSlotRecipe = defineSlotRecipe({
  className: "cm-dialog",
  slots: [
    "trigger",
    "backdrop",
    "positioner",
    "content",
    "title",
    "description",
    "closeTrigger",
    "header",
    "body",
    "footer",
  ],
  base: {
    backdrop: {
      position: "fixed",
      inset: 0,
      bg: "blackAlpha.600",
      "--dialog-z-index": "zIndex.popover",
      zIndex: "calc(var(--dialog-z-index) + var(--layer-index, 0) - 1)",
    },
    positioner: {
      position: "fixed",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      overscrollBehaviorY: "none",
      "--dialog-z-index": "zIndex.popover",
      zIndex: "calc(var(--dialog-z-index) + var(--layer-index, 0))",
    },
    content: {
      display: "flex",
      flexDirection: "column",
      // the panel's fading pink (layer style `pageBg`)
      layerStyle: "pageBg",
      color: "cm.text",
      outline: 0,
      boxShadow: "xl",
      w: "100%",
      maxW: { base: "100%", md: "36rem" },
      h: { base: "100dvh", md: "auto" },
      maxH: { base: "100dvh", md: "calc(100dvh - 4rem)" },
      borderRadius: "none",
      "html[data-animations] &": {
        _open: {
          animationName: "fade-in",
          animationDuration: "fade",
          animationTimingFunction: "fade",
        },
        _closed: {
          animationName: "fade-out",
          animationDuration: "fade",
          animationTimingFunction: "fade",
          animationFillMode: "forwards",
        },
      },
    },
    header: {
      display: "flex",
      alignItems: "flex-start",
      gap: 3,
      px: 4,
      pt: 4,
      pb: 2,
    },
    title: {
      flex: 1,
      textStyle: "larger",
      fontWeight: "bold",
    },
    body: {
      flex: 1,
      minH: 0,
      display: "flex",
      flexDirection: "column",
      gap: 3,
      px: 4,
    },
    footer: {
      display: "flex",
      justifyContent: "flex-end",
      flexWrap: "wrap",
      gap: 3,
      px: 4,
      py: 4,
    },
  },
});
