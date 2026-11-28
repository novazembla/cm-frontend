import { defineSlotRecipe } from "@chakra-ui/react";

// The result list of the place search as it rendered before the Combobox: a white box with a red border under the input,
// rows of 42 px with a grey highlight. The root, the control and the input have no styles of their own; the input keeps
// the `input` recipe.
export const comboboxSlotRecipe = defineSlotRecipe({
  className: "chakra-combobox",
  slots: [
    "root",
    "control",
    "input",
    "positioner",
    "content",
    "item",
    "itemText",
    "empty",
  ],
  base: {
    positioner: {
      zIndex: 1000,
    },
    content: {
      bg: "#fff",
      border: "1px solid",
      borderColor: "cm.accentLight",
      borderRadius: "md",
      p: "0",
      m: "0",
      maxH: "310px",
      overflowY: "auto",
      outline: "0",
    },
    // rows were list items, which the global list style spaces by 4 px (none after the last one)
    item: {
      p: "1",
      mb: "1",
      _last: { mb: "0" },
    },
    itemText: {
      display: "block",
      overflow: "hidden",
      textOverflow: "ellipsis",
      w: "100%",
      whiteSpace: "nowrap",
      cursor: "pointer",
      h: "42px",
      px: "2",
      borderRadius: "md",
      lineHeight: "42px",
      bg: "transparent",
      _highlighted: {
        bg: "gray.200",
      },
    },
    empty: {
      m: "1",
      _last: { mb: "0" },
      px: "2",
      cursor: "default",
      h: "42px",
      borderRadius: "md",
      lineHeight: "42px",
    },
  },
});
