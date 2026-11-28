import { defineSlotRecipe } from "@chakra-ui/react";

// The Chakra UI 2 table (size `md`) as it rendered: the base, and the `simple` look. The variant `plain` has no styles of its own.
export const tableSlotRecipe = defineSlotRecipe({
  className: "chakra-table",
  slots: [
    "root",
    "header",
    "body",
    "row",
    "columnHeader",
    "cell",
    "footer",
    "caption",
  ],
  base: {
    root: {
      fontVariantNumeric: "lining-nums tabular-nums",
      borderCollapse: "collapse",
      width: "full",
    },
    columnHeader: {
      fontFamily: "heading",
      fontWeight: "bold",
      textTransform: "uppercase",
      letterSpacing: "wider",
      textAlign: "start",
      px: "6",
      py: "3",
      lineHeight: "4",
      fontSize: "xs",
    },
    cell: {
      textAlign: "start",
      px: "6",
      py: "4",
      lineHeight: "5",
    },
    caption: {
      mt: 4,
      fontFamily: "heading",
      textAlign: "center",
      fontWeight: "medium",
      px: "6",
      py: "2",
      fontSize: "sm",
    },
  },
  variants: {
    variant: {
      simple: {
        columnHeader: {
          color: "gray.600",
          borderBottom: "1px",
          borderColor: "gray.100",
          "&[data-is-numeric=true]": {
            textAlign: "end",
          },
        },
        cell: {
          borderBottom: "1px",
          borderColor: "gray.100",
          "&[data-is-numeric=true]": {
            textAlign: "end",
          },
        },
        caption: {
          color: "gray.600",
        },
      },
      plain: {},
    },
  },
  defaultVariants: { variant: "simple" },
});
