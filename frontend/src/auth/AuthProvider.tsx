// Who is signed in, from Supabase's stored session (R62 to R64, R68).
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "../lib/supabase";

export type SignInResult = "signed-in" | "wrong-credentials" | "unreachable";

export interface Auth {
  status: "loading" | "signed-out" | "signed-in";
  email: string | null;
  signIn: (email: string, password: string) => Promise<SignInResult>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<Auth | null>(null);

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth needs an AuthProvider");
  return auth;
}

type Identity = { status: "loading" | "signed-out" } | { status: "signed-in"; email: string };

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [identity, setIdentity] = useState<Identity>({ status: "loading" });

  useEffect(() => {
    const apply = (session: { user: { email?: string } } | null) => {
      if (session?.user.email) {
        setIdentity({ status: "signed-in", email: session.user.email });
      } else {
        queryClient.clear(); // nothing of the last person's data stays behind
        setIdentity({ status: "signed-out" });
      }
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session));
    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  const signIn = useCallback<Auth["signIn"]>(async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) return "signed-in";
    return error.name === "AuthRetryableFetchError" ? "unreachable" : "wrong-credentials";
  }, []);

  // "local" because the browser's session is all there is to end; it needs no round trip.
  const signOut = useCallback(async () => {
    await supabase.auth.signOut({ scope: "local" });
  }, []);

  const value = useMemo<Auth>(
    () => ({
      status: identity.status,
      email: identity.status === "signed-in" ? identity.email : null,
      signIn,
      signOut,
    }),
    [identity, signIn, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
