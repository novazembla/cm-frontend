import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderApp } from "../support/renderApp";
import { callsOf, resetApolloCache, type GqlCall } from "../map/graphqlStub";
import { ApiImage } from "~/components/ui/ApiImage";
import { ImageStatusEnum } from "~/components/ui/ApiImageEnums";

// `useImageStatusPoll` runs inside every `ApiImage` (the upload zone, the cards, the detail pages). Here the image is
// drawn by itself, with the real Apollo client and a replaced `fetch`: the poll asks for the image's id every five
// seconds, and it stops after an error. The upload zone's own use (processing text, stop at ready) is in
// uploads-timing.test.tsx.
const Image = ({ id, status }: { id: number; status: ImageStatusEnum }) => (
  <ApiImage id={id} alt="Bild" status={status} showPlaceholder />
);

let calls: GqlCall[];
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

/** Answers `imageStatus` with the given HTTP status; 200 means "still processing". */
function stubStatus(httpStatus: number, graphqlErrors = false) {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init: { body: string }) => {
      const body = JSON.parse(init.body);
      calls.push({
        operationName: body.operationName,
        variables: body.variables,
      });
      if (graphqlErrors)
        return json({ errors: [{ message: "no such image" }] });
      if (httpStatus !== 200) return json({ error: "boom" }, httpStatus);
      return json({
        data: {
          imageStatus: {
            __typename: "ImageStatus",
            id: body.variables.id,
            status: 1,
            meta: {},
          },
        },
      });
    })
  );
}

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const polls = () => callsOf(calls, "imageStatus");

beforeEach(async () => {
  await resetApolloCache();
  vi.spyOn(console, "log").mockImplementation(() => undefined);
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "Date",
    ],
  });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("the status poll of an image that is still processing", () => {
  it("asks for the status of its own id every five seconds, and keeps asking while it is processing", async () => {
    stubStatus(200);
    await renderApp({
      Component: () => <Image id={42} status={ImageStatusEnum.PROCESSING} />,
    });
    expect(polls()).toHaveLength(0);

    await advance(4900);
    expect(polls()).toHaveLength(0);
    await advance(100);
    expect(polls()).toHaveLength(1);
    await advance(5000);
    expect(polls()).toHaveLength(2);
    expect(polls().map((c) => c.variables)).toEqual([{ id: 42 }, { id: 42 }]);
    expect(
      screen.getByText("Bild wird auf dem Server verarbeitet")
    ).toBeTruthy();
  });

  it("does not ask for an image that is ready, has failed or has no id", async () => {
    stubStatus(200);
    await renderApp({
      Component: () => (
        <>
          <Image id={1} status={ImageStatusEnum.READY} />
          <Image id={2} status={ImageStatusEnum.ERROR} />
          <ApiImage
            id={undefined}
            alt="Bild"
            status={ImageStatusEnum.PROCESSING}
          />
        </>
      ),
    });
    await advance(30000);
    expect(polls()).toHaveLength(0);
  });

  it("keeps asking after a GraphQL error answer (HTTP 200 with errors)", async () => {
    stubStatus(200, true);
    await renderApp({
      Component: () => <Image id={42} status={ImageStatusEnum.PROCESSING} />,
    });

    await advance(5000);
    expect(polls()).toHaveLength(1);
    await advance(5000);
    expect(polls()).toHaveLength(2);
    expect(
      screen.getByText("Bild wird auf dem Server verarbeitet")
    ).toBeTruthy();
  });

  it("stops asking after an HTTP 400 answer", async () => {
    stubStatus(400);
    await renderApp({
      Component: () => <Image id={42} status={ImageStatusEnum.PROCESSING} />,
    });

    await advance(5000);
    expect(polls()).toHaveLength(1);
    await advance(60000);
    expect(polls()).toHaveLength(1);
  });

  it("stops asking after an HTTP 500 answer that its retries did not change", async () => {
    stubStatus(500);
    await renderApp({
      Component: () => <Image id={42} status={ImageStatusEnum.PROCESSING} />,
    });

    // the client's retry link asks three times in all, with growing waits, before the poll sees the error
    await advance(5000);
    await advance(40000);
    const asked = polls().length;
    expect(asked).toBe(3);
    await advance(120000);
    expect(polls()).toHaveLength(asked);
  });
});
