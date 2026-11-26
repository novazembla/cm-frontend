import React, { forwardRef } from "react";
import { chakra, useChakraContext, useRecipe, type ButtonProps } from "@chakra-ui/react";

// The button of the theme. In Chakra UI 2 a state style on the call site (`_hover`, `_focus`, `_active`, ...) replaced the
// theme's style of the same state as a whole; Chakra UI 3 lays the two over each other, so what the theme draws for a state
// would show through. The theme's styles of the states a call site sets itself are left out here, which is what it looked like.
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, ref) {
  const system = useChakraContext();
  const recipe = useRecipe({ key: "button" });
  const [variantProps, rest] = recipe.splitVariantProps(props);
  const { css, className, ...others } = rest as ButtonProps;
  const styles: Record<string, unknown> = { ...recipe(variantProps) };
  for (const key of Object.keys(others)) {
    if (!key.startsWith("_")) continue;
    // the recipe's styles name a state by its selector, not by `_hover`
    for (const selector of [system.conditions.resolve(key)].flat()) delete styles[selector];
  }
  return (
    <chakra.button
      type="button"
      ref={ref}
      className={["chakra-button", className].filter(Boolean).join(" ")}
      css={[styles, css] as never}
      {...(others as object)}
    />
  );
});

export type { ButtonProps };
export default Button;
