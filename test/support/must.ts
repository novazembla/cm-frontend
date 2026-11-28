/**
 * Narrows a value that a test knows must exist: returns it, or throws a clear
 * error so a missing element or answer still fails the test. Use it where
 * a non-null assertion would otherwise stand. Only for code running in Node
 * or jsdom: a callback that Playwright runs inside the page cannot reach it.
 */
export function must<T>(value: T | null | undefined, what = "value"): T {
  if (value === null || value === undefined) {
    throw new Error(`Expected ${what} to exist, but it is ${String(value)}`);
  }
  return value;
}
