// Mount the real app's screens at a path, with a fresh cache, as a user would open them.
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { routes } from "../App";
import { AuthContext, type Auth } from "../auth/AuthProvider";
import { fakeSupabase } from "./supabase";
import { ToastProvider } from "../components/Toast";

const SIGNED_IN: Auth = {
  status: "signed-in",
  email: "ann@example.com",
  signIn: async () => "signed-in",
  signOut: async () => void (await fakeSupabase.auth.signOut()),
};

function testQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

/** The whole app, opened at `path`. Returns the user-event session and the router. */
export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={testQueryClient()}>
      <AuthContext.Provider value={SIGNED_IN}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { user, router };
}

/** One component on its own, with the providers it may need. */
export function renderWithProviders(ui: ReactNode) {
  const user = userEvent.setup();
  const router = createMemoryRouter([{ path: "*", element: ui }]);
  render(
    <QueryClientProvider client={testQueryClient()}>
      <AuthContext.Provider value={SIGNED_IN}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return { user, router };
}
