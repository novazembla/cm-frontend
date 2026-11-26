import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  ApolloLink,
  type ErrorLike,
  type MaybeMasked,
  type OperationVariables,
} from "@apollo/client";

import type { GraphQLFormattedError } from "graphql";
import { CombinedGraphQLErrors, ServerError } from "@apollo/client/errors";
import { ErrorLink } from "@apollo/client/link/error";
import { RetryLink } from "@apollo/client/link/retry";

import type { AppConfig } from "~/types";

import { appConfig } from "~/config/";

// Apollo 4 types the results by the default error policy, so the policy that
// the client below sets must be declared here.
declare module "@apollo/client" {
  namespace ApolloClient {
    namespace DeclareDefaultOptions {
      interface WatchQuery {
        errorPolicy: "all";
      }
      interface Query {
        errorPolicy: "all";
      }
      interface Mutate {
        errorPolicy: "all";
      }
    }
  }
}

// What a one-off query resolves with. `errors` keeps the shape of Apollo 3:
// the GraphQL errors of the answer, next to the data that came back.
type QueryResultWithErrors<TData> = {
  data: TData | undefined;
  error?: ErrorLike;
  errors?: ReadonlyArray<GraphQLFormattedError>;
};

type CultureMapClient = Omit<ApolloClient, "query"> & {
  query: <
    TData = unknown,
    TVariables extends OperationVariables = OperationVariables
  >(
    options: ApolloClient.QueryOptions<TData, TVariables>
  ) => Promise<QueryResultWithErrors<MaybeMasked<TData>>>;
};

// Apollo 4 puts network and server errors of a one-off query into `error` as
// well (the error policy covers them), so the query would resolve without
// data. The pages read `client.query` while they are built: a failing API
// must reject there, so that Next.js keeps the page it has. Only GraphQL
// errors resolve, with whatever data came back.
class CultureMapApolloClient extends ApolloClient {
  constructor(options: ApolloClient.Options) {
    super(options);
    const query = this.query;
    this.query = (async (...args: Parameters<typeof query>) => {
      const result = await query(...args);
      if (!result.error) return result;
      if (!CombinedGraphQLErrors.is(result.error)) throw result.error;
      return { ...result, errors: result.error.errors };
    }) as typeof query;
  }
}

let client: CultureMapClient | null = null;

const errorLink = new ErrorLink(({ error }) => {
  if (CombinedGraphQLErrors.is(error))
    // TODO: remove?
    error.errors.forEach((err) =>
      console.log(
        err,
        `[GQLError error]: ${err.message} ${err?.extensions?.code ?? ""}`
      )
    );
  else if (error) console.log(`[Network error]: ${error}`);
});

// Errors of the transport carry the HTTP status: 400, 403 and 404 will not
// get better by asking again.
const noRetryStatusCodes = [400, 403, 404];

const createApolloClient = (config: AppConfig): CultureMapClient => {
  return new CultureMapApolloClient({
    ssrMode: typeof window === "undefined",
    link: ApolloLink.from([
      new RetryLink({
        delay: {
          initial: 500,
          max: 20000,
          jitter: true,
        },
        attempts: {
          max: 3,
          retryIf: (error /* , _operation */) => {
            return (
              !!error &&
              !(
                ServerError.is(error) &&
                noRetryStatusCodes.includes(error.statusCode)
              )
            );
          },
        },
      }),
      errorLink,
      new HttpLink({
        uri: config.apiGraphQLUrl, // Server URL (must be absolute)
        // Apollo 4 asks for application/graphql-response+json by default; the
        // API has always seen "*/*" and keeps seeing it.
        headers: { Accept: "*/*" },
        // credentials: "include", // Additional fetch() options like `credentials` or `headers`
      }),
    ]),

    // TODO: find generic ways to manage the chache ...
    cache: new InMemoryCache({
      typePolicies: {
        Query: {
          fields: {
            events: {
              keyArgs: ["where", "orderBy"],
              merge(
                existing,
                incoming,
                { args: { pageIndex = 0, pageSize = 50 } }: { args: any }
              ) {
                const offset = pageIndex * pageSize;

                if (!incoming)
                  return {
                    totalCount: 0,
                    events: [],
                  };

                // Slicing is necessary because the existing data is
                // immutable, and frozen in development.
                const merged = existing?.events?.length
                  ? existing?.events.slice(0)
                  : [];
                for (let i = 0; i < incoming?.events?.length; i++) {
                  merged[offset + i] = incoming?.events[i];
                }
                return {
                  totalCount: incoming?.totalCount,
                  events: merged,
                };
              },
            },
            locations: {
              keyArgs: ["where", "orderBy"],
              merge(
                existing,
                incoming,
                { args: { pageIndex = 0, pageSize = 50 } }: { args: any }
              ) {
                const offset = pageIndex * pageSize;

                if (!incoming)
                  return {
                    totalCount: 0,
                    locations: [],
                  };

                // Slicing is necessary because the existing data is
                // immutable, and frozen in development.
                const merged = existing?.locations?.length
                  ? existing?.locations.slice(0)
                  : [];
                for (let i = 0; i < incoming?.locations?.length; i++) {
                  merged[offset + i] = incoming?.locations[i];
                }
                return {
                  totalCount: incoming?.totalCount,
                  locations: merged,
                };
              },
            },
            locationIds: {
              keyArgs: ["where"],
            },
          },
        },
      },
    }),
    defaultOptions: {
      watchQuery: {
        fetchPolicy: "cache-and-network",
        // "all" so that network errors reach the error UI (Apollo 4 applies
        // the policy to them too); GraphQL errors show their message as well.
        errorPolicy: "all"
      },
      query: {
        fetchPolicy: "cache-first",
        errorPolicy: "all"
      },
      mutate: {
        errorPolicy: "all"
      },
    },
  }) as unknown as CultureMapClient;
};

export const initializeClient = (settings: AppConfig) => {
  const aClient = client ?? createApolloClient(settings);

  // For SSG and SSR always create a new Apollo Client
  if (typeof window === "undefined") return aClient;
  // Create the Apollo Client once in the client
  if (!client) client = aClient;

  return aClient;
};

export const getApolloClient = () => initializeClient(appConfig);
