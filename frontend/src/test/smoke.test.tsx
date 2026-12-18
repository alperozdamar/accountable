import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi } from "./api";
import { sampleRoutes } from "./fixtures";
import { renderAt } from "./render";

describe("every screen opens", () => {
  it.each([
    ["/", "Dashboard"],
    ["/organizations", "Organizations"],
    ["/organizations/1", "Acme Analytics"],
    ["/contacts", "Contacts"],
    ["/contacts/1", "Rachel Kim"],
    ["/deals", "Deals"],
    ["/deals/1", "Data platform migration"],
    ["/pipeline", "Pipeline"],
  ])("%s", async (path, heading) => {
    mockApi(sampleRoutes());
    renderAt(path);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
  });
});
