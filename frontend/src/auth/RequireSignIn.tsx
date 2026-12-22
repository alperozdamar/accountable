import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { SignIn } from "./SignIn";

/** The app when someone is signed in, the sign-in screen when not. The address stays as asked (R63). */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === "loading") return null;
  return status === "signed-in" ? children : <SignIn />;
}
