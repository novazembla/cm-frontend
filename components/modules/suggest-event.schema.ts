// Loads the yup email rule of the app before any schema below calls `.email()`.
import "~/config";
import { boolean, object, string, type InferType } from "yup";
import { suggestionAddressShape } from "./suggest-address-fields.schema";

export const EventSuggestionSchema = object().shape({
  title: string().required(),
  description: string().max(2000).required(),
  ...suggestionAddressShape,
  directions: string().max(2000),
  organiser: string().max(500),
  isFree: boolean(),
  // t("suggestion.ticketFee.required", "Please state the admission costs for the event")
  ticketFee: string().when("isFree", {
    is: (value: unknown) => !value,
    then: (schema) => schema.required("suggestion.ticketFee.required").max(100),
    otherwise: (schema) => schema,
  }),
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
  facebook: string().url(),
  instagram: string().url(),
  website: string().url(),
  suggestionSubmittersName: string().required(),
  suggestionSubmittersEmail: string().email().required(),
  suggestionSubmittersPhone: string(),
  suggestionComments: string(),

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

/** What the form holds: the fields of the schema and those the page adds (the uploaded image, the chosen terms and dates). */
export type EventSuggestionFormValues = InferType<
  typeof EventSuggestionSchema
> & {
  heroImage?: number;
  heroImageClaimKey?: string;
  eventType?: string[];
  accessibility?: string[];
  dates?: { date: Date; begin: Date; end: Date }[];
  suggestionIsOwner?: boolean;
};
