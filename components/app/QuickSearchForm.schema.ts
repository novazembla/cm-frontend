// Loads the app's yup settings before the schema below is built.
import "~/config";
import { object, string } from "yup";

export const SearchFormSchema = object({
  search: string().min(3).required(),
});
