import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  ApolloLink,
} from "@apollo/client";

import { CombinedGraphQLErrors, ServerError } from "@apollo/client/errors";
import { ErrorLink } from "@apollo/client/link/error";
import { RetryLink } from "@apollo/client/link/retry";

import type { AppConfig } from "~/types";

import { appConfig } from "~/config/";

// Apollo 4 types the results by the default error policy, so the policy that
// the client below sets must be declared here.
declare module "@apollo/client" {
  // biome-ignore lint/style/noNamespace: Apollo's type extension point is a namespace; a module augmentation cannot use anything else
  namespace ApolloClient {
    // biome-ignore lint/style/noNamespace: part of the same Apollo extension point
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

type PagingArgs = { pageIndex?: number; pageSize?: number };

let client: ApolloClient | null = null;

const errorLink = new ErrorLink(({ error }) => {
  if (CombinedGraphQLErrors.is(error)) {
    // TODO: remove?
    for (const err of error.errors) {
      console.log(
        err,
        `[GQLError error]: ${err.message} ${err?.extensions?.code ?? ""}`
      );
    }
  } else if (error) console.log(`[Network error]: ${error}`);
});

// Errors of the transport carry the HTTP status: 400, 403 and 404 will not
// get better by asking again.
const noRetryStatusCodes = [400, 403, 404];

const createApolloClient = (config: AppConfig): ApolloClient => {
  return new ApolloClient({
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
        // The ids of quick search results are table ids: a location and an
        // event can share one, so the results are stored inside their group.
        SearchResultItem: { keyFields: false },
        Query: {
          fields: {
            events: {
              keyArgs: ["where", "orderBy"],
              merge(existing, incoming, { args }) {
                // the variables of our own list queries; both have a default
                const { pageIndex = 0, pageSize = 50 } = args as PagingArgs;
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
              merge(existing, incoming, { args }) {
                // the variables of our own list queries; both have a default
                const { pageIndex = 0, pageSize = 50 } = args as PagingArgs;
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
        errorPolicy: "all",
      },
      query: {
        fetchPolicy: "cache-first",
        errorPolicy: "all",
      },
      mutate: {
        errorPolicy: "all",
      },
    },
  });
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
