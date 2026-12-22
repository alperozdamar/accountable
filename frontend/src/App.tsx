import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider, type RouteObject } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireSignIn } from "./auth/RequireSignIn";
import { Shell } from "./components/Shell";
import { ToastProvider } from "./components/Toast";
import { ContactPage } from "./pages/ContactPage";
import { Contacts } from "./pages/Contacts";
import { Dashboard } from "./pages/Dashboard";
import { DealPage } from "./pages/DealPage";
import { Deals } from "./pages/Deals";
import { NotFound } from "./pages/NotFound";
import { OrganizationPage } from "./pages/OrganizationPage";
import { Organizations } from "./pages/Organizations";
import { Pipeline } from "./pages/Pipeline";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 5_000, retry: false, refetchOnWindowFocus: true },
    mutations: { retry: false },
  },
});

// Exported so the tests can mount the same screens in a memory router.
export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Shell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: "organizations", element: <Organizations /> },
      { path: "organizations/:id", element: <OrganizationPage /> },
      { path: "contacts", element: <Contacts /> },
      { path: "contacts/:id", element: <ContactPage /> },
      { path: "deals", element: <Deals /> },
      { path: "deals/:id", element: <DealPage /> },
      { path: "pipeline", element: <Pipeline /> },
      { path: "*", element: <NotFound /> },
    ],
  },
];

const router = createBrowserRouter(routes);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RequireSignIn>
          <ToastProvider>
            <RouterProvider router={router} />
          </ToastProvider>
        </RequireSignIn>
      </AuthProvider>
    </QueryClientProvider>
  );
}
