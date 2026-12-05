import { useRef, useEffect, useEffectEvent, useState } from "react";
import { chakra, Box } from "@chakra-ui/react";
import debounce from "lodash/debounce";

export const TrimmedTextWithBottomEdge = ({
  text,
  numLines = 3,
  edgeWidth = 60,
}: {
  text: string;
  numLines?: number;
  edgeWidth?: number;
}) => {
  const span = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState(text);
  // Measures with the current text and settings, whenever the window listener calls it.
  const onMeasure = useEffectEvent(() => {
    if (!span.current) return;
    span.current.innerText = text;

    const rects = span.current.getClientRects();
    if (rects.length < numLines) return;
    let shortEnough = false;
    let newOut = span.current.innerText;
    let count = Math.max(text.length - 60, 0);

    while (!shortEnough && count > 0) {
      span.current.innerText = span.current.innerText.slice(
        0,
        span.current.innerText.length - 1
      );
      const test = span.current.getClientRects();
      if (
        (test.length <= numLines &&
          test[test.length - 1].width < span.current.offsetWidth - edgeWidth) ||
        span.current.innerText.length === 60
      ) {
        shortEnough = true;
        newOut = span.current.innerText;
      }
      count -= 1;
    }

    if (count === 0) {
      span.current.innerText = text;
    }
    setOut(newOut);
  });

  // The window listener is added once, for the text of the first render; the effect event reads the current props.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the listener must be added once only; running it again on a new text would add a second one and measure at once, and the effect event already reads the current props
  useEffect(() => {
    if (!text.trim() || text.trim().length <= 60) return;

    const onResize = debounce(() => onMeasure(), 350);
    window.addEventListener("resize", onResize);
    onResize();
    document.addEventListener("DOMContentLoaded", onResize);

    return () => {
      onResize.cancel();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("DOMContentLoaded", onResize);
    };
  }, []);

  return (
    <Box>
      <chakra.span css={{ hyphens: "auto" }} ref={span}>
        {out}
      </chakra.span>
      {out !== text && <chakra.span>&hellip;</chakra.span>}
    </Box>
  );
};
