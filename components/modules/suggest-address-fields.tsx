import { string } from "yup";
import { FieldInput } from "~/components/forms/FieldInput";
import { FieldRow } from "~/components/forms/FieldRow";
import { TwoColFieldRow } from "~/components/forms/TwoColFieldRow";
import { useAppTranslations } from "~/hooks/useAppTranslations";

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

/** Street, house number, post code and city of the suggestion forms. */
export const SuggestionAddressFields = () => {
  const { t } = useAppTranslations();

  return (
    <>
      <TwoColFieldRow>
        <FieldRow>
          <FieldInput
            type="text"
            name="street1"
            id="street1"
            label={t("suggestion.field.label.street", "Street")}
            isRequired={true}
            settings={{
              hideLabel: false,
              placeholder: t(
                "suggestion.field.placeholder.street1",
                "Siegfriedstr."
              ),
            }}
          />
        </FieldRow>
        <FieldRow>
          <FieldInput
            type="text"
            name="houseNumber"
            id="houseNumber"
            label={t("suggestion.field.label.houseNumber", "House number")}
            isRequired={true}
            settings={{
              hideLabel: false,
              placeholder: t("suggestion.field.placeholder.houseNumber", "11"),
            }}
          />
        </FieldRow>
      </TwoColFieldRow>
      <TwoColFieldRow>
        <FieldRow>
          <FieldInput
            type="text"
            name="postCode"
            id="postCode"
            label={t("suggestion.field.label.postcode", "Post code")}
            isRequired={true}
            settings={{
              hideLabel: false,
              placeholder: t("suggestion.field.placeholder.postcode", "12345"),
            }}
          />
        </FieldRow>
        <FieldRow>
          <FieldInput
            type="text"
            name="city"
            id="city"
            label={t("suggestion.field.label.city", "City")}
            isRequired={true}
            settings={{
              hideLabel: false,
              defaultValue: "Berlin",
            }}
          />
        </FieldRow>
      </TwoColFieldRow>
    </>
  );
};
