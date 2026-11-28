import { defineSlotRecipe } from "@chakra-ui/react";

// The Chakra UI 2 radio (size `md`) as it rendered, with our changes: a label around a hidden input, the control and the text.
// The library's own dot (`_before`) is white on white and still takes its room; ours is the red `::after` dot.
export const radioGroupSlotRecipe = defineSlotRecipe({
  className: "chakra-radio-group",
  slots: [
    "root",
    "label",
    "item",
    "itemText",
    "itemControl",
    "indicator",
    "itemAddon",
    "itemIndicator",
  ],
  base: {
    item: {
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "top",
      cursor: "pointer",
      position: "relative",
      _disabled: {
        cursor: "not-allowed",
      },
    },
    itemControl: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
      w: "4",
      h: "4",
      transitionProperty: "box-shadow",
      transitionDuration: "normal",
      border: "2px solid",
      borderRadius: "10px",
      borderColor: "cm.accentLight",
      color: "white",
      _checked: {
        bg: "#fff",
        borderColor: "cm.500",
        color: "white",
        _hover: {
          bg: "cm.600",
          borderColor: "cm.600",
        },
        _disabled: {
          borderColor: "gray.200",
          bg: "gray.200",
          color: "gray.500",
        },
        _before: {
          content: '""',
          display: "inline-block",
          pos: "relative",
          w: "50%",
          h: "50%",
          borderRadius: "50%",
          bg: "currentColor",
        },
        position: "relative",
        "&::after": {
          position: "absolute",
          borderRadius: "10px",
          top: "1px",
          left: "1px",
          width: "10px",
          height: "10px",
          content: '""',
          bg: "cm.accentLight",
        },
      },
      _indeterminate: {
        bg: "cm.500",
        borderColor: "cm.500",
        color: "white",
      },
      _disabled: {
        bg: "gray.100",
        borderColor: "gray.300",
      },
      _focusVisible: {
        boxShadow: "outline",
      },
      _invalid: {
        borderColor: "red.500",
      },
    },
    itemText: {
      userSelect: "none",
      marginStart: "0.5rem",
      _disabled: {
        opacity: 0.4,
      },
      fontSize: "md",
    },
  },
});
