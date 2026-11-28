import { defineSlotRecipe } from "@chakra-ui/react";

// The side panels (phone menu, quick search): they fade in and out in 0.3 s, as they did before the library took over.
// The animations run once the page has marked itself (`data-animations` on <html>, see theme/recipes/motion.ts): the library
// keeps a closing panel in place until its animation has ended, so it must only be asked to animate where one can end.
export const drawerSlotRecipe = defineSlotRecipe({
  className: "cm-drawer",
  slots: [
    "trigger",
    "positioner",
    "content",
    "title",
    "description",
    "closeTrigger",
    "backdrop",
    "body",
    "footer",
    "header",
  ],
  base: {
    content: {
      // the panel is focused only as the focus trap's fallback
      outline: 0,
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
  },
});
