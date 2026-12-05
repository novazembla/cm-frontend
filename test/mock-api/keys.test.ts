// @vitest-environment node
import { describe, expect, it } from "vitest";
import { print } from "@apollo/client/utilities";
import type { DocumentNode } from "@apollo/client";
import { Kind, type OperationDefinitionNode } from "graphql";
import { operationKey } from "./operation-key.mjs";
import { settingsQuery, settingsQueryPartial } from "~/graphql/settings";
import {
  locationsIdsQuery,
  locationsQuery,
} from "~/components/modules/locationsShared";
import { locationsSearchGQL } from "~/components/modules/locationEmbedCodeSelect";
import { imageStatusGQL } from "~/hooks/useImageStatusPoll";
import { tourQuery } from "~/components/modules/tourShared";
import { pageQuery } from "~/components/modules/pageQuery";
import { eventCreateMutationGQL } from "~/components/modules/suggest-event";
import { locationCreateMutationGQL } from "~/components/modules/suggest-location";

// The key is what Apollo sends: the printed document, plus operationName when the document has one.
const sent = (doc: DocumentNode, variables: Record<string, unknown> = {}) => {
  const def = doc.definitions.find(
    (d): d is OperationDefinitionNode => d.kind === Kind.OPERATION_DEFINITION
  );
  // a variable is not part of the key; the body carries it as Apollo sends it
  const body = {
    operationName: def?.name?.value,
    query: print(doc),
    variables,
  };
  return operationKey(body);
};

describe("mock API operation key, for the app's real documents", () => {
  it("names a document by its operation name", () => {
    expect(sent(locationsIdsQuery)).toBe("locationsIds");
    expect(sent(imageStatusGQL)).toBe("imageStatus");
    expect(sent(eventCreateMutationGQL)).toBe("eventSuggestion");
    expect(sent(locationCreateMutationGQL)).toBe("suggestion");
  });

  it("names an anonymous document by its root fields, in document order", () => {
    expect(sent(settingsQuery)).toBe("frontendSettings");
    expect(sent(tourQuery)).toBe("frontendSettings+tour");
    expect(sent(pageQuery)).toBe("frontendSettings+page");
  });

  it("reads the root fields of the event and location documents, which nest their fields deeply", () => {
    const query = `
      query ($slug: String!) {
        ${settingsQueryPartial}
        event(slug: $slug) { id dates { begin } locations { id title } }
      }`;
    expect(operationKey({ query })).toBe("frontendSettings+event");
    expect(operationKey({ query: query.replace("event(", "location(") })).toBe(
      "frontendSettings+location"
    );
  });

  it("tells the two documents named locations apart by whether $pageIndex is declared", () => {
    expect(sent(locationsQuery)).toBe("locations");
    expect(sent(locationsSearchGQL)).toBe("locations:embedSearch");
  });

  it("does not depend on the variables sent, only on the declared signature", () => {
    expect(sent(locationsSearchGQL, { where: { fullText: "x" } })).toBe(
      "locations:embedSearch"
    );
    expect(sent(locationsQuery, { where: {} })).toBe("locations");
  });

  it("ignores comments, strings, aliases, __typename and arguments", () => {
    const query = `
      # events(foo) { not: real }
      query ($s: String = "} stray {") {
        __typename
        first: homepage(arg: { a: 1, b: "events {" }) { id # tail }
          nested { deep }
        }
        @include(if: true)
        events { totalCount }
      }`;
    expect(operationKey({ query })).toBe("homepage+events");
  });

  it("prefers operationName over the document, and names a document without operations 'unknown'", () => {
    expect(
      operationKey({
        operationName: "events",
        query: "query events { events { totalCount } }",
      })
    ).toBe("events");
    expect(operationKey({ query: "" })).toBe("unknown");
  });
});
