import { defineSlotRecipe } from "@chakra-ui/react";

// The Chakra UI 2 switch (size `md`) as it rendered, with our changes: a label around a hidden input, the track with its thumb
// and the text. The track is 1.875rem wide and 1rem high; the thumb moves by the difference.
export const switchSlotRecipe = defineSlotRecipe({
  className: "chakra-switch",
  slots: ["root", "label", "control", "thumb", "indicator"],
  base: {
    root: {
      display: "inline-block",
      position: "relative",
      verticalAlign: "middle",
      lineHeight: 0,
    },
    control: {
      display: "inline-flex",
      flexShrink: 0,
      justifyContent: "flex-start",
      boxSizing: "content-box",
      cursor: "pointer",
      borderRadius: "full",
      p: "0.5",
      width: "1.875rem",
      height: "4",
      transitionProperty: "common",
      transitionDuration: "fast",
      _focusVisible: {
        boxShadow: "outline",
      },
      _disabled: {
        opacity: 0.4,
        cursor: "not-allowed",
      },
      _checked: {
        bg: "cm.accentDark",
      },
      bg: "gray.400",
      _focus: {
        boxShadow: "0 0 3px 3px #E42B20",
      },
    },
    thumb: {
      bg: "white",
      transitionProperty: "transform",
      transitionDuration: "normal",
      borderRadius: "inherit",
      width: "4",
      height: "4",
      _checked: {
        transform: "translateX(calc(1.875rem - 1rem))",
      },
    },
    label: {
      userSelect: "none",
      marginStart: "0.5rem",
    },
  },
});
