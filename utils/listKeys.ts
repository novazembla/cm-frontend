/**
 * Pairs each value of a list that has no id of its own with a key made of the
 * value itself; a value that comes up again gets a count, so keys stay unique.
 */
export const withUniqueKeys = <T>(
  values: readonly T[],
  toText: (value: T) => string = String
): { key: string; value: T }[] => {
  const seen = new Map<string, number>();
  return values.map((value) => {
    const text = toText(value);
    const count = seen.get(text) ?? 0;
    seen.set(text, count + 1);
    return { key: count === 0 ? text : `${text}#${count}`, value };
  });
};
