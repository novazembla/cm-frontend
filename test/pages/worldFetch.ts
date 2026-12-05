import { vi } from "vitest";
import { parse } from "graphql";
import { getApolloClient } from "~/services";
import { world } from "../fixtures/world";
import { keyOf } from "./worldApollo";

/**
 * Runs the real Apollo client of the site (`getApolloClient()`: its RetryLink, ErrorLink, HttpLink
 * and the error classes) against the recorded world. Only the global `fetch` is replaced, so what the
 * client does with a status, a content type and a body is the production code's own work. (Apollo's
 * HttpLink looks the global `fetch` up on every request, so a stub installed after the client was
 * built is reached.) Compare `stubWorldClient` (worldApollo.ts), which replaces `client.query` and
 * therefore skips the links.
 *
 * Install it inside a test or a `beforeEach`: test/setup.ts stubs `fetch` in its own `beforeEach`
 * and unstubs all globals in `afterEach`, which also removes this stub.
 *
 * Answers, as the mock API of the page tests sends them:
 *   - `data` / `errors`: status 200, `content-type: application/json; charset=utf-8`, body
 *     `{ data, errors }` (`errors` left out when absent);
 *   - `status` / `body`: that status; an object body goes out as JSON with the same content type,
 *     a text body goes out with no content type at all (the mock sets none either). Apollo treats
 *     every answer that is not `application/graphql-response+json` as plain JSON.
 *   - an unrecorded request rejects the fetch with the `unmatched` text and is listed in `unmatched`;
 *     nothing is guessed.
 *
 * `overrides` answer a key from a function of the variables instead of the world.
 *
 * Retries: the RetryLink retries a network error and every non-2xx answer except 400, 403 and 404,
 * up to three attempts, with real delays from 500 ms (jittered). A test of a 500 answer therefore
 * uses fake timers (`vi.useFakeTimers()` and `vi.advanceTimersByTimeAsync`) or waits for the delays,
 * and counts `calls`: one entry per attempt.
 *
 * Cache: the client is a module-level singleton with one InMemoryCache. `resetWorldClientCache()`
 * empties it (`client.clearStore()`, no production change); `stubWorldFetch` calls it, so every test
 * that installs the stub starts with an empty cache.
 */

export type FetchOverride = {
  data?: unknown;
  errors?: unknown[];
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
};

export type FetchCall = {
  key: string;
  variables: Record<string, unknown>;
  operationName: string | undefined;
  headers: Record<string, string>;
};

/** The request the app's own client sends. */
type SentRequest = {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
};

const JSON_TYPE = "application/json; charset=utf-8";

function headersOfInit(init: RequestInit | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  new Headers(init?.headers).forEach((value, name) => {
    out[name] = value;
  });
  return out;
}

function respond(answer: FetchOverride): Response {
  const headers = answer.headers ?? {};
  if (answer.status !== undefined || answer.body !== undefined) {
    const status = answer.status ?? 200;
    const body = answer.body ?? "";
    if (typeof body === "string")
      // bytes, not a string: a string body would add a text/plain content type the mock does not send
      return new Response(new TextEncoder().encode(body), { status, headers });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": JSON_TYPE, ...headers },
    });
  }
  const body: Record<string, unknown> = { data: answer.data ?? null };
  if (answer.errors) body.errors = answer.errors;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": JSON_TYPE, ...headers },
  });
}

/** Empties the cache of the shared client, so an answer of one test is not served in the next. */
export async function resetWorldClientCache() {
  await getApolloClient().clearStore();
}

export function stubWorldFetch(
  overrides: Record<
    string,
    (variables: Record<string, unknown>) => FetchOverride
  > = {}
) {
  const calls: FetchCall[] = [];
  const unmatched: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: unknown, init?: RequestInit) => {
      const body: SentRequest = JSON.parse(String(init?.body ?? "{}"));
      const key = keyOf(parse(body.query));
      const variables = body.variables ?? {};
      calls.push({
        key,
        variables,
        operationName: body.operationName,
        headers: headersOfInit(init),
      });
      if (overrides[key]) return respond(overrides[key](variables));
      const answer = world.answer(key, variables);
      if ("unmatched" in answer) {
        unmatched.push(answer.unmatched);
        throw new Error(`world: ${answer.unmatched}`);
      }
      return respond(answer);
    })
  );
  // the clear runs in the test's own turn; it settles before the first query is sent
  const ready = resetWorldClientCache();
  return { calls, unmatched, ready };
}
