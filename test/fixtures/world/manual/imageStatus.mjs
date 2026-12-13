// The answer of the image-status poll for an image that was uploaded in a suggestion form.
// Per image id: UPLOADED, then PROCESSING, then READY (and READY from there on).
// ImageStatusEnum: UPLOADED 0, PROCESSING 1, READY 4 (components/ui/ApiImage.tsx).
const SEQUENCE = [0, 1, 4];

/** A handler with its own counters; the world scenario makes a new one each time it loads. */
export function createImageStatus() {
  const polls = new Map();
  return (variables) => {
    const id = variables?.id;
    const n = polls.get(id) ?? 0;
    polls.set(id, n + 1);
    const status = SEQUENCE[Math.min(n, SEQUENCE.length - 1)];
    return { imageStatus: { __typename: "ImageStatus", id, status, meta: {} } };
  };
}

export const sampleVariables = { id: 1, claimKey: "claim-key-1" };
