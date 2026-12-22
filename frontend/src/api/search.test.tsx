import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { mockApi } from "../test/api";
import { useSearch, type SearchResults } from "./search";

const results: SearchResults = { organizations: [{ id: 1, name: "Acme" }], contacts: [], deals: [] };

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

describe("useSearch", () => {
  it("asks the API for the trimmed, encoded text", async () => {
    const api = mockApi({ "GET /search": results });
    const { result } = renderHook(() => useSearch("  a&b c "), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(results));
    expect(api.calls.map((c) => c.path)).toEqual(["/search?q=a%26b%20c"]);
  });

  it("does not ask for fewer than 2 characters", () => {
    const api = mockApi({ "GET /search": results });
    const { result } = renderHook(() => useSearch(" a "), { wrapper });
    expect(result.current.data).toBeUndefined();
    expect(api.calls).toHaveLength(0);
  });
});
