import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchResults } from "../api/search";
import { mockApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import { SearchBox } from "./SearchBox";

const matches: SearchResults = {
  organizations: [{ id: 1, name: "Acme Analytics" }],
  contacts: [{ id: 4, name: "Ann Acme", organization_name: "Acme Analytics" }],
  deals: [{ id: 7, name: "Acme renewal", organization_name: "Acme Analytics", stage: "proposal" }],
};
const nothing: SearchResults = { organizations: [], contacts: [], deals: [] };

// Time moves on its own, so the app and user events run as usual; the debounce is stepped by hand.
beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

function open(results: SearchResults = matches) {
  const api = mockApi({ "GET /search": results });
  const { user, router } = renderWithProviders(<SearchBox />);
  const box = screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });
  return { api, user, router, box };
}

async function pause() {
  await act(() => vi.advanceTimersByTimeAsync(250));
}

describe("SearchBox", () => {
  it("shows nothing and asks nothing for under 2 characters", async () => {
    const { api, user, box } = open();
    await user.type(box, "a");
    await pause();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(api.calls).toHaveLength(0);
  });

  it("waits for a pause in typing before asking", async () => {
    const { api, user, box } = open();
    await user.type(box, "acm");
    expect(api.calls).toHaveLength(0);
    await pause();
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    expect(api.calls).toHaveLength(1);
  });

  it("groups the results, with the organization and the stage beside them", async () => {
    const { user, box } = open();
    await user.type(box, "acm");
    await pause();
    const list = await screen.findByRole("listbox");
    const groups = within(list).getAllByRole("group");
    expect(groups.map((g) => g.firstElementChild?.textContent)).toEqual(["Organizations", "Contacts", "Deals"]);
    const [contact] = within(groups[1]).getAllByRole("option");
    expect(contact).toHaveTextContent("Ann AcmeAcme Analytics");
    expect(within(groups[2]).getByRole("option")).toHaveTextContent("Acme renewalAcme Analytics · Proposal");
  });

  it("leaves out a group with no matches", async () => {
    const { user, box } = open({ ...nothing, organizations: matches.organizations });
    await user.type(box, "acm");
    await pause();
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("group")).toHaveLength(1);
    expect(within(list).queryByText("Contacts")).not.toBeInTheDocument();
  });

  it("says what had no results", async () => {
    const { user, box } = open(nothing);
    await user.type(box, "zzz");
    await pause();
    expect(await screen.findByText("No results for “zzz”")).toBeInTheDocument();
    expect(screen.getByText("No results", { selector: ".sr-only" })).toBeInTheDocument();
  });

  it("moves through the results with the arrow keys and opens the selected one with Enter", async () => {
    const { user, box, router } = open();
    await user.type(box, "acm");
    await pause();
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    const [, contact] = screen.getAllByRole("option");
    expect(contact).toHaveAttribute("aria-selected", "true");
    expect(box).toHaveAttribute("aria-activedescendant", contact.id);
    await user.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/contacts/4");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("wraps around at both ends", async () => {
    const { user, box } = open();
    await user.type(box, "acm");
    await pause();
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowUp}");
    expect(screen.getAllByRole("option")[2]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
  });

  it("closes on Escape and keeps the text", async () => {
    const { user, box } = open();
    await user.type(box, "acm");
    await pause();
    await screen.findByRole("listbox");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box).toHaveValue("acm");
  });

  it("opens the page of a result picked with the mouse", async () => {
    const { user, box, router } = open();
    await user.type(box, "acm");
    await pause();
    await user.click(await screen.findByRole("option", { name: /Acme renewal/ }));
    expect(router.state.location.pathname).toBe("/deals/7");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("announces how many results there are", async () => {
    const { user, box } = open();
    await user.type(box, "acm");
    await pause();
    await screen.findByRole("listbox");
    expect(screen.getByText("3 results")).toBeInTheDocument();
    expect(box).toHaveAttribute("aria-expanded", "true");
  });

  it("takes no more than the 200 characters the API accepts", () => {
    const { box } = open();
    expect(box).toHaveAttribute("maxlength", "200");
  });

  it("takes focus when / is pressed with no field focused", async () => {
    const { user, box } = open();
    await user.keyboard("/");
    expect(box).toHaveFocus();
    expect(box).toHaveValue("");
  });

  it("does not take the / typed into another field", async () => {
    const { user, box } = open();
    const other = document.body.appendChild(document.createElement("input"));
    other.focus();
    await user.keyboard("/");
    expect(other).toHaveFocus();
    expect(box).not.toHaveFocus();
    other.remove();
  });
});
