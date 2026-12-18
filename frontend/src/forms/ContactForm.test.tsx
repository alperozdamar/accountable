import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiError, mockApi } from "../test/api";
import { contacts, organizations } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { ContactFormPanel } from "./ContactForm";

const rachel = contacts[0];

function openForm(props: Partial<Parameters<typeof ContactFormPanel>[0]> = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const view = renderWithProviders(<ContactFormPanel open onClose={onClose} onSaved={onSaved} {...props} />);
  return { ...view, onClose, onSaved };
}

describe("ContactFormPanel", () => {
  it("waits for the organizations, then shows the contact's organization chosen", async () => {
    mockApi({ "GET /organizations": organizations });
    openForm({ contact: rachel });
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await screen.findByLabelText("Organization")).toHaveValue("1");
    expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("First name")).toHaveValue("Rachel");
    expect(screen.getByLabelText("Status")).toHaveValue("customer");
  });

  it("asks for the required fields before saving", async () => {
    const { sent } = mockApi({ "GET /organizations": organizations });
    const { user } = openForm();
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Enter a first name")).toBeInTheDocument();
    expect(screen.getByText("Enter a last name")).toBeInTheDocument();
    expect(screen.getByLabelText("Organization")).toHaveAccessibleDescription("Choose an organization");
    expect(sent("POST", "/contacts")).toHaveLength(0);
  });

  it("refuses an email address that isn't one", async () => {
    mockApi({ "GET /organizations": organizations });
    const { user } = openForm({ organizationId: 1 });
    await user.type(await screen.findByLabelText("Email (optional)"), "rachel-at-acme");
    await user.click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
  });

  it("adds a contact at the preselected organization, starting as a lead", async () => {
    const created = { ...rachel, id: 9, first_name: "Ada", last_name: "Park", status: "lead" };
    const { sent } = mockApi({ "GET /organizations": organizations, "POST /contacts": created });
    const { user, onClose, onSaved } = openForm({ organizationId: 2 });
    expect(await screen.findByLabelText("Organization")).toHaveValue("2");
    await user.type(screen.getByLabelText("First name"), "Ada");
    await user.type(screen.getByLabelText("Last name"), "Park");
    await user.type(screen.getByLabelText("Email (optional)"), "ada@northwind.example");
    await user.click(screen.getByRole("button", { name: "Add contact" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("POST", "/contacts")[0].body).toEqual({
      first_name: "Ada",
      last_name: "Park",
      email: "ada@northwind.example",
      phone: "",
      job_title: "",
      organization_id: 2,
      status: "lead",
    });
    expect(onSaved).toHaveBeenCalledWith(created);
  });

  it("saves an edited contact with a PUT", async () => {
    const { sent } = mockApi({
      "GET /organizations": organizations,
      "PUT /contacts/:id": (body: object) => ({ ...rachel, ...body }),
    });
    const { user, onClose } = openForm({ contact: rachel });
    await user.selectOptions(await screen.findByLabelText("Organization"), "Northwind Health");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/contacts/1")[0].body).toMatchObject({ first_name: "Rachel", organization_id: 2 });
  });

  it("shows a field-named server error beside that field", async () => {
    mockApi({ "GET /organizations": organizations, "PUT /contacts/:id": apiError(422, "phone: Too many digits") });
    const { user, onClose } = openForm({ contact: rachel });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByText("Too many digits")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone (optional)")).toHaveAttribute("aria-invalid", "true");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows any other server error at the top of the form", async () => {
    mockApi({ "GET /organizations": organizations, "PUT /contacts/:id": apiError(404, "That contact was deleted.") });
    const { user } = openForm({ contact: rachel });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That contact was deleted.");
  });

  it("Cancel closes without saving", async () => {
    const { sent } = mockApi({ "GET /organizations": organizations });
    const { user, onClose } = openForm();
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(sent("POST", "/contacts")).toHaveLength(0);
  });
});
