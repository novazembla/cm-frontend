import { defineSlotRecipe } from "@chakra-ui/react";

// The Chakra UI 2 checkbox (size `md`) as it rendered, with our changes: a label around a hidden input, the control and the text.
// The check mark of the library was white on white and is not drawn; the checked state is our red dot.
export const checkboxSlotRecipe = defineSlotRecipe({
  className: "chakra-checkbox",
  slots: ["root", "label", "control", "indicator", "group"],
  base: {
    root: {
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      verticalAlign: "top",
      position: "relative",
      _disabled: {
        cursor: "not-allowed",
      },
    },
    control: {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      verticalAlign: "top",
      userSelect: "none",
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
    label: {
      marginStart: "0.5rem",
      userSelect: "none",
      _disabled: {
        opacity: 0.4,
      },
      fontSize: "md",
    },
  },
});
