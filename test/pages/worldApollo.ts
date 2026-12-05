import { vi } from "vitest";
import type { DefaultContext, DocumentNode } from "@apollo/client";
import { CombinedGraphQLErrors } from "@apollo/client/errors";
import { Kind } from "graphql";
import type { FieldNode, OperationDefinitionNode } from "graphql";
import { getApolloClient } from "~/services";
import { world } from "../fixtures/world";

/**
 * The key a recorded answer is filed under: the operation name, else the root
 * fields in document order joined with "+" (the rule of the mock API).
 */
export function keyOf(query: DocumentNode): string {
  const op = query.definitions.find(
    (d): d is OperationDefinitionNode => d.kind === Kind.OPERATION_DEFINITION
  );
  if (op?.name?.value) return op.name.value;
  return (op?.selectionSet.selections ?? [])
    .filter((s): s is FieldNode => s.kind === Kind.FIELD)
    .map((s) => s.name.value)
    .join("+");
}

export type ClientCall = {
  key: string;
  variables: Record<string, unknown> | undefined;
  context: DefaultContext | undefined;
};

type FakeQueryOptions = {
  query: DocumentNode;
  variables?: Record<string, unknown>;
  context?: DefaultContext;
};

/**
 * Stubs `getApolloClient().query` with the recorded world: each call is
 * answered by `world.answer(key, variables)`, and an unrecorded request fails
 * the test. `overrides` answer a key from an inline function instead.
 */
export function stubWorldClient(
  overrides: Record<
    string,
    (variables: Record<string, unknown> | undefined) => unknown
  > = {}
) {
  const calls: ClientCall[] = [];
  const fakeQuery = async (options: FakeQueryOptions) => {
    const key = keyOf(options.query);
    calls.push({ key, variables: options.variables, context: options.context });
    if (overrides[key]) return { data: overrides[key](options.variables) };
    const answer = world.answer(key, options.variables);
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
  };
  // `query` is generic and overloaded; the stub answers any document
  vi.spyOn(getApolloClient(), "query").mockImplementation(fakeQuery as never);
  return calls;
}

/** The headers a read carried, or undefined when it carried none. */
export const headersOf = (call: ClientCall) => call.context?.headers;
