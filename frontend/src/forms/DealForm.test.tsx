import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Contact, DealInput, Organization } from "../api/types";
import { DealForm } from "./DealForm";

const org = (id: number, name: string) =>
  ({
    id,
    name,
    website: "",
    industry: "",
    notes: "",
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
  }) as Organization;
const person = (id: number, first: string, organization_id: number, organization_name: string) =>
  ({ id, first_name: first, last_name: "Test", organization_id, organization_name, status: "lead" }) as Contact;

const organizations = [org(1, "Acme"), org(2, "Northwind")];
const contacts = [person(1, "Ann", 1, "Acme"), person(2, "Bob", 1, "Acme"), person(3, "Cat", 2, "Northwind")];

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}) {
  const onSave = vi.fn<(input: DealInput) => Promise<void>>(async () => {});
  render(<DealForm organizations={organizations} contacts={contacts} onSave={onSave} onCancel={() => {}} {...props} />);
  return { onSave, user: userEvent.setup() };
}

const options = (label: string) =>
  within(screen.getByLabelText(label))
    .getAllByRole("option")
    .map((o) => o.textContent);

describe("DealForm", () => {
  it("checks required fields before saving", async () => {
    const { onSave, user } = setup();
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Enter a name for the deal")).toBeInTheDocument();
    expect(screen.getByText("Enter the deal's value")).toBeInTheDocument();
    expect(screen.getByText("Choose the expected close date")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("refuses values that aren't whole dollars", async () => {
    const { onSave, user } = setup();
    await user.type(screen.getByLabelText("Name"), "Big deal");
    await user.type(screen.getByLabelText("Value in US dollars"), "12.50");
    await user.type(screen.getByLabelText("Expected close date"), "2027-01-31");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Enter a value in whole dollars, zero or more")).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("offers only the chosen organization's contacts", async () => {
    const { user } = setup();
    expect(options("Main contact (optional)")).toEqual([
      "No main contact",
      "Ann Test, Acme",
      "Bob Test, Acme",
      "Cat Test, Northwind",
    ]);
    await user.selectOptions(screen.getByLabelText("Organization (optional)"), "Northwind");
    expect(options("Main contact (optional)")).toEqual(["No main contact", "Cat Test"]);
    await user.selectOptions(screen.getByLabelText("Organization (optional)"), "Acme");
    expect(options("Main contact (optional)")).toEqual(["No main contact", "Ann Test", "Bob Test"]);
  });

  it("clears a contact who isn't at the newly chosen organization", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Main contact (optional)"), "Cat Test, Northwind");
    await user.selectOptions(screen.getByLabelText("Organization (optional)"), "Acme");
    expect(screen.getByLabelText("Main contact (optional)")).toHaveValue("");
  });

  it("preselects the stage picked from a board column, with its usual probability", async () => {
    const { onSave, user } = setup({ defaults: { stage: "proposal" } });
    expect(screen.getByLabelText("Stage")).toHaveValue("proposal");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue(50);

    await user.type(screen.getByLabelText("Name"), "Acme — 50 seats");
    await user.selectOptions(screen.getByLabelText("Organization (optional)"), "Acme");
    await user.selectOptions(screen.getByLabelText("Main contact (optional)"), "Bob Test");
    await user.type(screen.getByLabelText("Value in US dollars"), "48,500");
    await user.type(screen.getByLabelText("Expected close date"), "2027-01-31");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(onSave).toHaveBeenCalledWith({
      name: "Acme — 50 seats",
      organization_id: 1,
      contact_id: 2,
      stage: "proposal",
      value: 48500,
      probability: 50,
      close_date: "2027-01-31",
    });
  });

  it("changing the stage fills in its usual probability", async () => {
    const { user } = setup();
    await user.selectOptions(screen.getByLabelText("Stage"), "negotiation");
    expect(screen.getByLabelText("Probability of close (%)")).toHaveValue(75);
  });
});
