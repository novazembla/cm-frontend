import { defineSlotRecipe } from "@chakra-ui/react";
import { panelMotion } from "./motion";

// The Chakra UI 2 accordion as it rendered, with our changes: the item (v2 `container`), the trigger (`button`), the content
// (the open-and-close wrapper v2 drew around its `panel`), the body (`panel`) and the indicator (`icon`).
// The content opens and closes with the timings of Chakra UI 2 (theme/recipes/motion.ts).
export const accordionSlotRecipe = defineSlotRecipe({
  className: "chakra-accordion",
  slots: [
    "root",
    "item",
    "itemTrigger",
    "itemContent",
    "itemBody",
    "itemIndicator",
  ],
  base: {
    root: {},
    item: {
      borderTopWidth: "1px",
      borderColor: "inherit",
      _last: {
        borderBottomWidth: "1px",
      },
      border: "none",
      pt: 1,
      _first: {
        pt: 0,
      },
      overflowAnchor: "none",
    },
    itemTrigger: {
      display: "flex",
      alignItems: "center",
      width: "100%",
      outline: "2px solid transparent",
      outlineOffset: "2px",
      transitionProperty: "common",
      transitionDuration: "normal",
      fontSize: "1rem",
      _focusVisible: {
        boxShadow: "outline",
      },
      _hover: {
        bg: "none",
        borderColor: "cm.accentLight",
      },
      _disabled: {
        opacity: 0.4,
        cursor: "not-allowed",
      },
      px: "4",
      py: "2",
      borderBottom: "1px solid",
      borderColor: "cm.accentDark",
      _focus: {
        boxShadow: "none",
      },
      pr: 2,
      pl: 0,
      pt: 2,
    },
    itemContent: {
      overflow: "hidden",
      display: "block",
      ...panelMotion,
    },
    itemBody: {
      pt: 0,
      px: 0,
      pb: 0,
    },
    itemIndicator: {
      // the sizes of the chevron icon
      width: "1em",
      height: "1em",
      display: "inline-block",
      lineHeight: "1em",
      flexShrink: 0,
      color: "currentColor",
      verticalAlign: "middle",
      opacity: 1,
      transition: "transform 0.2s",
      transformOrigin: "center",
      _open: {
        transform: "rotate(-180deg)",
      },
      fontSize: "1.25em",
    },
  },
});
