import React from "react";
import { Field } from "@chakra-ui/react";

// The label of a form field. A required field shows its star after the text (Chakra UI 2 drew it inside its label;
// Chakra UI 3 leaves it to the call site).
export const FieldLabel = ({ children, ...props }: React.ComponentProps<typeof Field.Label>) => (
  <Field.Label {...props}>
    {children}
    <Field.RequiredIndicator />
  </Field.Label>
);

export default FieldLabel;
