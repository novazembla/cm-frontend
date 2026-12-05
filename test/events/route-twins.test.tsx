import { staticAnswer } from "../support/staticAnswer";
import { beforeEach, describe, expect, it } from "vitest";
import * as eventsIndex from "~/pages/events/index";
import * as eventsFilter from "~/pages/events/[filter]";
import * as veranstaltungenIndex from "~/pages/veranstaltungen/index";
import * as veranstaltungenFilter from "~/pages/veranstaltungen/[filter]";
import { frontendSettings } from "../fixtures/frontendSettings";
import { resetApolloCache, stubGraphql } from "../map/graphqlStub";

// getStaticProps of the event list pages, called as functions with a stubbed API.
const ctx = (locale: string, filter?: string) =>
  ({ locale, params: filter === undefined ? {} : { filter } }) as never;

beforeEach(async () => {
  await resetApolloCache();
  stubGraphql({ anonymous: () => ({ frontendSettings }) });
});

describe.each([
  ["events", eventsFilter, eventsIndex],
  ["veranstaltungen", veranstaltungenFilter, veranstaltungenIndex],
])("event list route twin %s", (_name, filterPage, indexPage) => {
  it("hands the filter segment to the page unchanged", async () => {
    const result = staticAnswer(
      await filterPage.getStaticProps(ctx("de", "date=weekend&tet=50"))
    );
    expect(result.props.filter).toBe("date=weekend&tet=50");
    expect(result.props.frontendSettings).toEqual(frontendSettings);
    expect(result.revalidate).toBe(300);
  });

  it("an empty filter segment becomes an empty string", async () => {
    const result = staticAnswer(await filterPage.getStaticProps(ctx("en")));
    expect(result.props.filter).toBe("");
  });

  it("renders any filter on demand", async () => {
    expect(await filterPage.getStaticPaths({} as never)).toEqual({
      paths: [],
      fallback: "blocking",
    });
  });

  it("the page without a filter sends no filter prop", async () => {
    const result = staticAnswer(await indexPage.getStaticProps(ctx("de")));
    expect(result.props).not.toHaveProperty("filter");
  });
});
