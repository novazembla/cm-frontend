import { expect, it } from "vitest";
import { headersOf, type ClientCall } from "./worldApollo";

/**
 * The preview rule of every detail read: the bearer header goes only with a
 * read that is a preview read AND has an access token.
 */
export function itSendsPreviewHeaderOnlyOnPreviewReads(
  run: (extra: Record<string, unknown>) => Promise<ClientCall[]>
) {
  it("a preview read with an access token sends it as a bearer header", async () => {
    const calls = await run({
      preview: true,
      previewData: { accessToken: "tok-1" },
    });
    expect(calls).toHaveLength(1);
    expect(headersOf(calls[0])).toEqual({ authorization: "Bearer tok-1" });
  });

  it("a normal read sends no header, even when preview data is around", async () => {
    const calls = await run({
      preview: false,
      previewData: { accessToken: "tok-1" },
    });
    expect(headersOf(calls[0])).toBeUndefined();
  });

  it("a read without preview fields sends no header", async () => {
    const calls = await run({});
    expect(headersOf(calls[0])).toBeUndefined();
  });

  it("a preview read without an access token sends no header", async () => {
    const calls = await run({ preview: true, previewData: {} });
    expect(headersOf(calls[0])).toBeUndefined();
  });
}
