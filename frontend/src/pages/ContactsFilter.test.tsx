import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import type { Contact } from "../api/types";
import type { ContactStatus } from "../lib/stages";
import { ContactsTable } from "./Contacts";

function contact(id: number, first: string, last: string, status: ContactStatus, org = "Acme"): Contact {
  return {
    id,
    first_name: first,
    last_name: last,
    email: `${first.toLowerCase()}@example.test`,
    phone: "",
    job_title: "",
    organization_id: 1,
    organization_name: org,
    status,
    created_by_email: null,
    created_at: "",
    updated_at: "",
  };
}

const contacts = [
  contact(1, "Ann", "Able", "lead"),
  contact(2, "Bob", "Baker", "lead", "Northwind"),
  contact(3, "Cat", "Cole", "qualified", "Northwind"),
  contact(4, "Dan", "Diaz", "customer"),
  contact(5, "Eve", "Ellis", "customer", "Northwind"),
];

function Harness() {
  const [status, setStatus] = useState<ContactStatus | "all">("all");
  const noop = () => {};
  return (
    <ContactsTable
      contacts={contacts}
      status={status}
      onStatusChange={setStatus}
      onOpen={noop}
      onEdit={noop}
      onDelete={noop}
      onAdd={noop}
    />
  );
}

function shownNames() {
  const table = screen.getByRole("table", { name: "Contacts" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);
}

describe("contacts status filter", () => {
  it("shows a count for each status", () => {
    render(<Harness />);
    const group = screen.getByRole("group", { name: "Filter by status" });
    expect(within(group).getByRole("button", { name: /All/ })).toHaveTextContent("All5");
    expect(within(group).getByRole("button", { name: /Leads/ })).toHaveTextContent("Leads2");
    expect(within(group).getByRole("button", { name: /Qualified/ })).toHaveTextContent("Qualified1");
    expect(within(group).getByRole("button", { name: /Customers/ })).toHaveTextContent("Customers2");
  });

  it("filters by status and works together with the search", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: /Customers/ }));
    expect(screen.getByRole("button", { name: /Customers/ })).toHaveAttribute("aria-pressed", "true");
    expect(shownNames()).toEqual(["Dan Diaz", "Eve Ellis"]);

    await user.type(screen.getByRole("searchbox"), "northwind");
    expect(shownNames()).toEqual(["Eve Ellis"]);

    await user.click(screen.getByRole("button", { name: /Leads/ }));
    expect(shownNames()).toEqual(["Bob Baker"]);

    await user.click(screen.getByRole("button", { name: /All/ }));
    expect(shownNames()).toEqual(["Bob Baker", "Cat Cole", "Eve Ellis"]);
  });
});
