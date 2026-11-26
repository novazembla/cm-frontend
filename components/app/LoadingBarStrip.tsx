import React from "react";
import { Box } from "@chakra-ui/react";

// The strip across the top of the page while a route loads: it grows from the left edge, then shrinks to the right edge.
// The classes carry no style; they are the hook the tests select.
export const LoadingBarStrip = ({
  color,
  visible,
}: {
  color: string;
  visible: boolean;
}) => (
  <Box
    className={`loadingbar ${visible ? "loading" : ""}`}
    position="fixed"
    top="0"
    left="0"
    zIndex={3000}
    w="0px"
    h="3px"
    bg={color}
    display={visible ? "block" : "none"}
    animation={visible ? "loading-bar-cross 1.5s infinite" : undefined}
  />
);
