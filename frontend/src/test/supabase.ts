// A stand-in for lib/supabase.ts: holds a session in memory and tells listeners when it changes.
import { vi } from "vitest";

export interface FakeSession {
  access_token: string;
  user: { id: string; email: string };
}

type Listener = (event: string, session: FakeSession | null) => void;

export const RIGHT_PASSWORD = "right-password";

let current: FakeSession | null = null;
const listeners = new Set<Listener>();

export function fakeSessionFor(email: string): FakeSession {
  return { access_token: `token-for-${email}`, user: { id: `id-${email}`, email } };
}

/** Change the session the way Supabase does: every listener hears about it. */
export function setFakeSession(session: FakeSession | null) {
  current = session;
  listeners.forEach((listener) => listener(session ? "SIGNED_IN" : "SIGNED_OUT", session));
}

export function resetFakeSupabase(session: FakeSession | null = fakeSessionFor("ann@example.com")) {
  current = session;
  listeners.clear();
  fakeSupabase.auth.getSession.mockClear();
  fakeSupabase.auth.signOut.mockClear();
}

export const fakeSupabase = {
  auth: {
    getSession: vi.fn(async () => ({ data: { session: current } })),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    signInWithPassword: vi.fn(async ({ email, password }: { email: string; password: string }) => {
      if (password !== RIGHT_PASSWORD) return { error: { name: "AuthApiError", message: "Invalid login credentials" } };
      setFakeSession(fakeSessionFor(email));
      return { error: null };
    }),
    signOut: vi.fn(async () => {
      setFakeSession(null);
      return { error: null };
    }),
  },
};
