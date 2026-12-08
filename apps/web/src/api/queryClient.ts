import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./client";
import { queryKeys } from "./hooks";

/** If any request finds the session has expired, drop the user back to sign-in. */
function handleUnauthenticated(client: QueryClient, error: unknown) {
  if (error instanceof ApiError && error.status === 401) {
    client.setQueryData(queryKeys.me, null);
  }
}

export function createQueryClient() {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => handleUnauthenticated(client, error),
    }),
    mutationCache: new MutationCache({
      onError: (error) => handleUnauthenticated(client, error),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        // Don't retry client errors (4xx): they won't fix themselves.
        retry: (failureCount, error) =>
          !(
            error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500
          ) && failureCount < 2,
      },
    },
  });
  return client;
}
