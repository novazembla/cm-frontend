import React from "react";
import type { ApolloClient } from "@apollo/client";
import { ApolloProvider } from "@apollo/client/react";
import { getApolloClient } from "~/services";

export const AppApolloProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  return (
    // The client is an ApolloClient; its type only differs in the result of `query`.
    <ApolloProvider client={getApolloClient() as unknown as ApolloClient}>
      {children}
    </ApolloProvider>
  );
};

export default AppApolloProvider;
