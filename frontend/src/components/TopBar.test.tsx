import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "../test/api";
import { sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

describe("the top bar", () => {
  it("holds the search box and the user menu on every page", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals");
    await screen.findByRole("heading", { level: 1, name: "Deals" });
    const search = screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });
    const menuButton = screen.getByRole("button", { name: "User menu" });
    expect(search.closest("header")).toContainElement(menuButton);
  });

  it("leaves the sidebar without a theme toggle", async () => {
    mockApi(sampleRoutes());
    renderAt("/");
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(screen.queryByRole("button", { name: /dark mode|light mode/i })).not.toBeInTheDocument();
  });
});
