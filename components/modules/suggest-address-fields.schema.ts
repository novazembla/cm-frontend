import { string } from "yup";

/** The rules of the address fields of the suggestion forms. */
export const suggestionAddressShape = {
  street1: string().required(),
  houseNumber: string().required(),
  // t("validation.error.postcode", "Please provide a valid postcode")
  // Kept as text so a leading zero survives; blanks inside are dropped.
  postCode: string()
    .transform((value) =>
      typeof value === "string" ? value.replace(/\s/g, "") : value
    )
    .matches(/^\d+$/, "validation.error.postcode")
    .required("validation.error.postcode"),
  city: string().required(),
};
