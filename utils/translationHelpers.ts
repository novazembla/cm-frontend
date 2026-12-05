import type { TextValue } from "~/types/api";
import { isObject } from "./isObject";

export const getMultilangSortedList = <
  K extends string,
  T extends Record<K, TextValue>,
>(
  arr: T[],
  accessor: K,
  getMultilangValue: (data: TextValue) => string
): T[] => {
  if (!Array.isArray(arr) || arr.length === 0) return arr;

  if (!isObject(arr[0]) || !(accessor in arr[0])) {
    console.error(
      `getMultilangSortedList() Accessor ${accessor} not found in object`
    );
    return arr;
  }

  return [...arr].sort((a, b) => {
    const valueA = getMultilangValue(a[accessor]).toLowerCase();
    const valueB = getMultilangValue(b[accessor]).toLowerCase();

    if (valueA < valueB) return -1;
    if (valueA > valueB) return 1;

    return 0;
  });
};
