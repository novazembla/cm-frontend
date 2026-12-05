import { vi } from "vitest";
import type { GqlCall, GqlHandler, GqlVariables } from "../map/graphqlStub";

/** The visitor comes back to the history entry with this key by the back or forward button. */
export function popTo(key: string, path = "/") {
  window.history.replaceState({ key }, "", path);
  window.dispatchEvent(new PopStateEvent("popstate", { state: { key } }));
}

type SeedEntry = {
  list: "events" | "locations";
  queryKey: string;
  count: number;
  anchor?: { id: string; top: number } | null;
  scrollY?: number;
};

/** What a list saved when the visitor left it. */
export function seedEntry(key: string, entry: SeedEntry) {
  window.sessionStorage.setItem(
    `cm-list:${key}`,
    JSON.stringify({
      v: 1,
      anchor: null,
      scrollY: 0,
      savedAt: Date.now(),
      ...entry,
    })
  );
}

type StoredEntry = SeedEntry & {
  v: number;
  savedAt: number;
  anchor: { id: string; top: number } | null;
  scrollY: number;
};

export const storedEntry = (key: string): StoredEntry | null => {
  const raw = window.sessionStorage.getItem(`cm-list:${key}`);
  return raw ? JSON.parse(raw) : null;
};

export type Held = {
  call: GqlCall;
  release: () => void;
  fail: () => void;
};

/**
 * Answers the GraphQL requests of the app like `stubGraphql`, and holds the ones `hold` names until the test releases
 * them, so that the order of the answers is the test's.
 */
export function holdGraphql(
  handlers: Record<string, GqlHandler>,
  hold: (call: GqlCall) => boolean = () => false
) {
  const calls: GqlCall[] = [];
  const held: Held[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url: unknown, init: { body: string }) =>
        new Promise<Response>((resolve) => {
          const body: { operationName?: string; variables: GqlVariables } =
            JSON.parse(init.body);
          const call: GqlCall = {
            operationName: body.operationName ?? "anonymous",
            variables: body.variables,
          };
          calls.push(call);
          const answer = () =>
            resolve(
              new Response(
                JSON.stringify({
                  data: handlers[call.operationName](call.variables),
                }),
                { status: 200, headers: { "content-type": "application/json" } }
              )
            );
          if (hold(call))
            held.push({
              call,
              release: answer,
              // an error the API reports: a failed connection would be tried again by the app's retry link
              fail: () =>
                resolve(
                  new Response(
                    JSON.stringify({
                      errors: [{ message: "the request failed" }],
                    }),
                    {
                      status: 200,
                      headers: { "content-type": "application/json" },
                    }
                  )
                ),
            });
          else answer();
        })
    )
  );
  /** Answers what is still held, so that no request is in flight when the next test resets the store. */
  const drain = () => {
    for (const request of held) request.release();
  };
  return { calls, held, drain };
}

/** The window has no layout in jsdom: the card with this id stands `top` px from the top of the window. */
export function placeCard(id: string, top: number) {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
    function (this: Element) {
      return {
        top: this.getAttribute("data-id") === id ? top : 0,
        bottom: 0,
        left: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      };
    }
  );
}
