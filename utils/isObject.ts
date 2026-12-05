export const isObject = (objValue: unknown): objValue is object => {
  return (
    !!objValue &&
    typeof objValue === "object" &&
    objValue.constructor === Object
  );
};
