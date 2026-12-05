import { defineSlotRecipe } from "@chakra-ui/react";
import { panelMotion } from "./motion";

// What Chakra UI 2's `Collapse` drew: a box that hides what overflows it, and the height and fade it moved with.
export const collapsibleSlotRecipe = defineSlotRecipe({
  className: "chakra-collapsible",
  slots: ["root", "trigger", "content", "indicator"],
  base: {
    content: {
      overflow: "hidden",
      display: "block",
      ...panelMotion,
    },
  },
});
