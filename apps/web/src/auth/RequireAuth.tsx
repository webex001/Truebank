import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { queryKeys } from "../api/hooks";
import { FullPageLoader } from "../components/StatusViews";
import { useAuth } from "./AuthProvider";

/** Route guard: signed-out users are sent to sign in, then returned where they were going. */
export function RequireAuth() {
  const { user, isLoading, signedOutByUser } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const signedOut = !isLoading && !user;

  // After sign-out or an expired session, drop the previous user's cached data so
  // the next user never sees it. This runs after the signed-in pages have
  // unmounted, so nothing is left observing these queries to refetch them.
  useEffect(() => {
    if (!signedOut) return;
    queryClient.removeQueries({
      predicate: (q) => q.queryKey[0] !== queryKeys.me[0],
    });
    queryClient.getMutationCache().clear();
  }, [signedOut, queryClient]);

  if (isLoading) return <FullPageLoader />;
  if (!user) {
    const from = signedOutByUser
      ? undefined
      : location.pathname + location.search;
    return (
      <Navigate to="/sign-in" replace state={from ? { from } : undefined} />
    );
  }
  return <Outlet />;
}

/** The opposite: signed-in users don't need the sign-in page. */
export function RedirectIfSignedIn() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageLoader />;
  if (user) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? "/"} replace />;
  }
  return <Outlet />;
}
