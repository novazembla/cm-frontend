// A lazy query that is started again, or whose component goes away, rejects
// the promise of the earlier run with an AbortError. That is expected and
// nothing to report; the hook state belongs to the latest run.
export const ignoreAbort = <T>(promise: Promise<T>): void => {
  promise.catch((error: unknown) => {
    if ((error as { name?: string } | null)?.name === "AbortError") return;
    console.error(error);
  });
};
