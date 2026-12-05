// Loads the yup email rule of the app before any schema below calls `.email()`.
import "~/config";
import { boolean, object, string, type InferType } from "yup";
import { suggestionAddressShape } from "./suggest-address-fields.schema";

export const SuggestionSchema = object().shape({
  title: string().required(),
  description: string().max(2000).required(),
  ...suggestionAddressShape,
  description_other: string().max(2000),
  phone1: string(),
  alt: string().when("heroImage", {
    is: (value: unknown) =>
      !!value && !Number.isNaN(Number(value)) && Number(value) > 0,
    then: (schema) => schema.required(),
    otherwise: (schema) => schema,
  }),
  credits: string().when("heroImage", {
    is: (value: unknown) =>
      !!value && !Number.isNaN(Number(value)) && Number(value) > 0,
    then: (schema) => schema.required(),
    otherwise: (schema) => schema,
  }),
  email1: string().email(),
  facebook: string().url(),
  bluesky: string().url(),
  instagram: string().url(),
  youtube: string().url(),
  website: string().url(),
  suggestionSubmittersName: string().required(),
  suggestionSubmittersEmail: string().email().required(),

  // t("suggestion.imageConfirmation.required", "Please confirm that the image can be published on our website")
  suggestionSubmittersImageRightsConfirmation: boolean().when("heroImage", {
    is: (value: unknown) =>
      !!value && !Number.isNaN(Number(value)) && Number(value) > 0,
    then: (schema) =>
      schema
        .required("suggestion.imageConfirmation.required")
        .oneOf([true], "suggestion.imageConfirmation.required"),
    otherwise: (schema) => schema,
  }),

  // t("suggestion.tAndC.required", "Please confirm our terms and conditions")
  suggestionTandC: boolean()
    .required("suggestion.tAndC.required")
    .oneOf([true], "suggestion.tAndC.required"),
});

/** What the form holds: the fields of the schema and those the page adds (the uploaded image, the chosen terms). */
export type SuggestionFormValues = InferType<typeof SuggestionSchema> & {
  heroImage?: number;
  heroImageClaimKey?: string;
  typeOfInstitution?: string[];
  targetAudience?: string[];
  typeOfOrganisation?: string[];
  accessibility?: string[];
  suggestionIsOwner?: boolean;
};
