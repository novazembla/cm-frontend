import { defineSlotRecipe } from "@chakra-ui/react";

// The Chakra UI 2 form control as it rendered: the box around label, input and error (v2 `Form` container), the label
// (`FormLabel`, size `md`), the star of a required field and the error text (`FormError`).
export const fieldSlotRecipe = defineSlotRecipe({
  className: "chakra-field",
  slots: ["root", "label", "requiredIndicator", "errorText", "helperText"],
  base: {
    root: {
      width: "100%",
      position: "relative",
    },
    label: {
      display: "block",
      textAlign: "start",
      fontSize: "md",
      marginEnd: "3",
      mb: "2",
      fontWeight: "medium",
      transitionProperty: "common",
      transitionDuration: "normal",
      opacity: 1,
      _disabled: {
        opacity: 0.4,
      },
    },
    requiredIndicator: {
      marginStart: "1",
      color: "red.500",
    },
    errorText: {
      display: "flex",
      alignItems: "center",
      color: "red.500",
      mt: "2",
      fontSize: "sm",
      lineHeight: "normal",
    },
    helperText: {
      mt: "2",
      color: "gray.600",
      lineHeight: "normal",
      fontSize: "sm",
    },
  },
});
