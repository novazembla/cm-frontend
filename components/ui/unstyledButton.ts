// A button without the look of the theme's default (solid) variant: no background, the text colour of its
// surroundings and no padding. Spread it first among a button's props, so the props after it win.
// The hover, focus and active states are listed because the solid variant would otherwise paint them.
export const unstyledButtonProps = {
  bg: "none",
  color: "inherit",
  display: "inline",
  lineHeight: "inherit",
  m: "0",
  p: "0",
  _hover: { bg: "none", color: "white" },
  _focus: { bg: "none" },
  _active: { bg: "none" },
} as const;
