import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { fakeSupabase, resetFakeSupabase, RIGHT_PASSWORD } from "../test/supabase";
import { AuthProvider } from "./AuthProvider";
import { RequireSignIn } from "./RequireSignIn";

// The app's own shape: the router sits inside the gate, so the address survives the sign-in.
function openSignedOut(path: string) {
  resetFakeSupabase(null);
  const router = createMemoryRouter([{ path: "*", element: <p>The page you asked for</p> }], {
    initialEntries: [path],
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <RequireSignIn>
          <RouterProvider router={router} />
        </RequireSignIn>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router };
}

async function fillIn(user: ReturnType<typeof userEvent.setup>, password: string) {
  await user.type(await screen.findByLabelText("Email"), "ann@example.com");
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

describe("SignIn", () => {
  it("shows only the name, two labeled fields and a button, with no other way in", async () => {
    openSignedOut("/deals/1");
    expect(await screen.findByRole("heading", { name: "Accountable" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.queryByText("The page you asked for")).not.toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("keeps the email and empties the password after a wrong password", async () => {
    const { user } = openSignedOut("/");
    await fillIn(user, "nope");
    expect(await screen.findByText("That email or password is not right")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("ann@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("says so when the sign-in service can't be reached", async () => {
    const { user } = openSignedOut("/");
    fakeSupabase.auth.signInWithPassword.mockResolvedValueOnce({
      error: { name: "AuthRetryableFetchError", message: "Failed to fetch" },
    });
    await fillIn(user, RIGHT_PASSWORD);
    expect(await screen.findByText(/Can't reach the sign-in service/)).toBeInTheDocument();
  });

  it("opens the page that was asked for after signing in", async () => {
    const { user, router } = openSignedOut("/deals/1");
    await fillIn(user, RIGHT_PASSWORD);
    expect(await screen.findByText("The page you asked for")).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/deals/1");
  });
});
