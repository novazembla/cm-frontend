import { vi } from "vitest";
import type { DocumentNode } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { getApolloClient } from "~/services";
import { world } from "../fixtures/world";

/**
 * The key a recorded answer is filed under: the operation name, else the root
 * fields in document order joined with "+" (the rule of the mock API).
 */
export function keyOf(query: DocumentNode): string {
  const op: any = query.definitions.find(
    (d) => d.kind === "OperationDefinition"
  );
  if (op?.name?.value) return op.name.value;
  return (op?.selectionSet?.selections ?? [])
    .filter((s: any) => s.kind === "Field")
    .map((s: any) => s.name.value)
    .join("+");
}

export type ClientCall = { key: string; variables: any; context: any };

/**
 * Stubs `getApolloClient().query` with the recorded world: each call is
 * answered by `world.answer(key, variables)`, and an unrecorded request fails
 * the test. `overrides` answer a key from an inline function instead.
 */
export function stubWorldClient(
  overrides: Record<string, (variables: any) => any> = {}
) {
  const calls: ClientCall[] = [];
  vi.spyOn(getApolloClient(), "query").mockImplementation((async (
    options: any
  ) => {
    const key = keyOf(options.query);
    calls.push({ key, variables: options.variables, context: options.context });
    if (overrides[key]) return { data: overrides[key](options.variables) };
    const answer: any = world.answer(key, options.variables);
    if ("unmatched" in answer) throw new Error(`world: ${answer.unmatched}`);
    // Apollo 4 with errorPolicy "all": the GraphQL errors come back in `error`, next to the data
    if (answer.errors?.length) {
      const data = answer.data ?? null;
      return {
        data,
        error: new CombinedGraphQLErrors({ data, errors: answer.errors }),
      };
    }
    return { data: answer.data ?? null };
  }) as any);
  return calls;
}

/** The headers a read carried, or undefined when it carried none. */
export const headersOf = (call: ClientCall) => call.context?.headers;
