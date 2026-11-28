import React, { cloneElement, isValidElement } from "react";
import type { ButtonProps } from "@chakra-ui/react";
import { Button } from "~/components/ui/Button";

export type IconButtonProps = Omit<ButtonProps, "children"> & {
  /** What the button shows; the accessible name comes from `aria-label`. */
  icon: React.ReactElement;
  "aria-label": string;
  ref?: React.Ref<HTMLButtonElement>;
};

// A button that holds only an icon: no horizontal or vertical padding, and the icon is hidden from assistive technology.
// (The library's own IconButton enlarges its icons and takes them as children, which would change how the buttons look.)
export function IconButton({
  icon,
  "aria-label": ariaLabel,
  ref,
  ...rest
}: IconButtonProps) {
  return (
    <Button px="0" py="0" ref={ref} aria-label={ariaLabel} {...rest}>
      {isValidElement(icon)
        ? cloneElement(icon as React.ReactElement<any>, {
            "aria-hidden": true,
            focusable: false,
          })
        : null}
    </Button>
  );
}
