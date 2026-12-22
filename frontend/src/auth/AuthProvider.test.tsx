import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { fakeSessionFor, resetFakeSupabase, setFakeSession } from "../test/supabase";
import { AuthProvider, useAuth } from "./AuthProvider";
import { RequireSignIn } from "./RequireSignIn";

function Page() {
  const { email, signOut } = useAuth();
  return (
    <>
      <p>Signed in as {email}</p>
      <button type="button" onClick={() => void signOut()}>
        Leave
      </button>
    </>
  );
}

function mount(queryClient = new QueryClient()) {
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RequireSignIn>
          <Page />
        </RequireSignIn>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

describe("AuthProvider", () => {
  it("shows the sign-in screen when there is no session", async () => {
    resetFakeSupabase(null);
    mount();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument();
  });

  it("shows the app when a session is stored", async () => {
    mount();
    expect(await screen.findByText("Signed in as ann@example.com")).toBeInTheDocument();
  });

  it("signs out, shows the sign-in screen and clears the cached data", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["deals"], [{ id: 1 }]);
    mount(queryClient);
    (await screen.findByRole("button", { name: "Leave" })).click();
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(queryClient.getQueryData(["deals"])).toBeUndefined();
  });

  it("shows the sign-in screen again when the session runs out", async () => {
    mount();
    await screen.findByText("Signed in as ann@example.com");
    act(() => setFakeSession(null));
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument();
  });

  it("shows the app after a sign-in elsewhere in the page", async () => {
    resetFakeSupabase(null);
    mount();
    await screen.findByRole("button", { name: "Sign in" });
    act(() => setFakeSession(fakeSessionFor("kim@example.com")));
    await waitFor(() => expect(screen.getByText("Signed in as kim@example.com")).toBeInTheDocument());
  });
});
