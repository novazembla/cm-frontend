// Hand-written answers of the two mutations (they write data, so nothing is recorded).
// The schema returns `Location!` for both, so both answers carry __typename "Location".

/** The success answers: functions of the variables, returning the `data` of the answer. */
export const success = {
  suggestion: () => ({ suggestion: { __typename: "Location", id: 9001 } }),
  eventSuggestion: () => ({
    eventSuggestion: { __typename: "Location", id: 9002 },
  }),
};

/** Named validation-error answers, ready for `mock.override(key, { data, errors })`. */
export const validationErrors = {
  suggestion: {
    data: null,
    errors: [
      { message: "Validation failed", extensions: { code: "BAD_USER_INPUT" } },
    ],
  },
  eventSuggestion: {
    data: null,
    errors: [
      { message: "Validation failed", extensions: { code: "BAD_USER_INPUT" } },
    ],
  },
};

/** Variables the shape check calls the success handlers with. */
export const sampleVariables = { data: {} };
