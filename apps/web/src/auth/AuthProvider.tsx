import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError } from "../api/client";
import { queryKeys } from "../api/hooks";
import type { User } from "../api/types";

interface Credentials {
  email: string;
  password: string;
}
interface Registration extends Credentials {
  firstName: string;
  lastName: string;
}

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  /**
   * True after the user chose to sign out, as opposed to their session
   * expiring. The route guard then doesn't offer to return to the page they
   * were on: the next person to sign in shouldn't land there.
   */
  signedOutByUser: boolean;
  signIn: (c: Credentials) => Promise<User>;
  signUp: (r: Registration) => Promise<User>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchMe(): Promise<User | null> {
  try {
    return (await api<{ user: User }>("/auth/me")).user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: queryKeys.me,
    queryFn: fetchMe,
    staleTime: Infinity,
    retry: false,
  });
  const [signedOutByUser, setSignedOutByUser] = useState(false);

  const signInMutation = useMutation({
    mutationFn: (body: Credentials) =>
      api<{ user: User }>("/auth/login", { body }).then((r) => r.user),
    onSuccess: (user) => {
      setSignedOutByUser(false);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
  const signUpMutation = useMutation({
    mutationFn: (body: Registration) =>
      api<{ user: User }>("/auth/register", { body }).then((r) => r.user),
    onSuccess: (user) => {
      setSignedOutByUser(false);
      queryClient.setQueryData(queryKeys.me, user);
    },
  });

  const value = useMemo<AuthContextValue>(
    () => ({
      user: me.data ?? null,
      isLoading: me.isPending,
      signedOutByUser,
      signIn: signInMutation.mutateAsync,
      signUp: signUpMutation.mutateAsync,
      signOut: async () => {
        await api("/auth/logout", { method: "POST" }).catch(() => undefined);
        setSignedOutByUser(true);
        // Only mark the user signed out here. Clearing the cache now would make the
        // still-mounted pages refetch without a session (401s) and would detach the
        // `me` query from its observer. RequireAuth clears the cache once the
        // signed-in pages have unmounted.
        queryClient.setQueryData(queryKeys.me, null);
      },
    }),
    [
      me.data,
      me.isPending,
      signedOutByUser,
      signInMutation.mutateAsync,
      signUpMutation.mutateAsync,
      queryClient,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
