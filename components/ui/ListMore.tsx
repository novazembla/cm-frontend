import { Box } from "@chakra-ui/react";
import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { LoadingIcon } from "~/components/ui/LoadingIcon";
import { useAppTranslations } from "~/hooks/useAppTranslations";
import { useAutoLoad } from "~/hooks/useAutoLoad";

// Hidden from the screen, still read by assistive technology and reachable by keyboard.
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
} as const;

/**
 * The end of a list that loads in pages: the marker that starts the next page when it comes near the window, the
 * "load more" button, and the message that tells a screen reader how many items are shown. While the list loads by
 * itself the button is hidden on screen, and it shows when it has the keyboard focus.
 */
export function ListMore({
  count,
  totalCount,
  loading,
  loadingMore,
  error,
  holding,
  queryKey,
  label,
  onLoadMore,
  showSpinner,
}: {
  count: number;
  totalCount: number;
  /** Any request is running: the first page, a filter change, a further page. */
  loading: boolean;
  /** A further page is being loaded. */
  loadingMore: boolean;
  error: boolean;
  /** The list is being restored: no button and no loading by itself until it stands. */
  holding: boolean;
  /** What the list shows (its filter and order): another one starts the count of pages added anew. */
  queryKey: string | null;
  label: string;
  onLoadMore: () => Promise<unknown> | undefined | void;
  showSpinner: boolean;
}) {
  const { t } = useAppTranslations();
  const { markerRef, mode } = useAutoLoad({
    count,
    totalCount,
    queryKey,
    enabled: !holding && !loading && !error,
    onLoadMore,
  });

  // The first count is the list as it came for the filter shown; a message follows every page added after it. The
  // first page of another filter is not a page added, so the count starts anew when it has arrived.
  const [first, setFirst] = useState<{
    queryKey: string | null;
    count: number;
  } | null>(null);
  if (
    !loading &&
    !holding &&
    count > 0 &&
    (first === null || first.queryKey !== queryKey)
  )
    setFirst({ queryKey, count });
  const shown =
    first !== null && first.queryKey === queryKey && count > first.count
      ? t("list.shown", "{{shown}} of {{total}} shown", {
          shown: count,
          total: totalCount,
        })
      : "";

  const showButton =
    !holding && !error && count < totalCount && (!loading || loadingMore);

  return (
    <>
      <Box ref={markerRef} aria-hidden="true" h="1px" />
      {showButton && (
        <Box
          textAlign="center"
          mt="2em"
          css={
            mode === "auto"
              ? { "&:not(:focus-within)": visuallyHidden }
              : undefined
          }
        >
          <Button
            aria-disabled={loadingMore || undefined}
            onClick={() => {
              if (loadingMore) return;
              Promise.resolve(onLoadMore()).catch(() => undefined);
            }}
            variant="ghost"
          >
            {label}
          </Button>
        </Box>
      )}
      {showSpinner && loadingMore && <LoadingIcon />}
      <Box role="status" css={visuallyHidden}>
        {shown}
      </Box>
    </>
  );
}
