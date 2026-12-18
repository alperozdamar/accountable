import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiError, mockApi } from "../test/api";
import { organizations } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { OrganizationFormPanel } from "./OrganizationForm";

const acme = organizations[0];

function openForm(props: Partial<Parameters<typeof OrganizationFormPanel>[0]> = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const view = renderWithProviders(<OrganizationFormPanel open onClose={onClose} onSaved={onSaved} {...props} />);
  return { ...view, onClose, onSaved };
}

describe("OrganizationFormPanel", () => {
  it("asks for a name before saving", async () => {
    const { sent } = mockApi({});
    const { user } = openForm();
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Enter the organization's name")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(sent("POST", "/organizations")).toHaveLength(0);
  });

  it("adds an organization with what was entered", async () => {
    const created = { ...acme, id: 7, name: "Brightline" };
    const { sent } = mockApi({ "POST /organizations": created });
    const { user, onClose, onSaved } = openForm();
    expect(screen.getByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), "Brightline");
    await user.type(screen.getByLabelText("Website (optional)"), "https://brightline.example");
    await user.selectOptions(screen.getByLabelText("Industry (optional)"), "Retail");
    await user.type(screen.getByLabelText("Notes (optional)"), "Met at a conference");
    await user.click(screen.getByRole("button", { name: "Add organization" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("POST", "/organizations")[0].body).toEqual({
      name: "Brightline",
      website: "https://brightline.example",
      industry: "Retail",
      notes: "Met at a conference",
    });
    expect(onSaved).toHaveBeenCalledWith(created);
  });

  it("edits an organization, starting from its saved values", async () => {
    const { sent } = mockApi({ "PUT /organizations/:id": (body: object) => ({ ...acme, ...body }) });
    const { user, onClose } = openForm({ organization: acme });
    expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Acme Analytics");
    expect(screen.getByLabelText("Industry (optional)")).toHaveValue("Software");

    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Acme Data");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/organizations/1")[0].body).toMatchObject({ name: "Acme Data", website: acme.website });
  });

  it("shows a duplicate name beside the name field", async () => {
    mockApi({ "POST /organizations": apiError(409, "An organization named Acme already exists.") });
    const { user, onClose } = openForm();
    await user.type(screen.getByLabelText("Name"), "acme");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("An organization named Acme already exists.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows a field-named server error beside that field", async () => {
    mockApi({ "POST /organizations": apiError(422, "website: Enter a web address") });
    const { user } = openForm();
    await user.type(screen.getByLabelText("Name"), "Brightline");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByText("Enter a web address")).toBeInTheDocument();
    expect(screen.getByLabelText("Website (optional)")).toHaveAttribute("aria-invalid", "true");
  });

  it("shows any other server error at the top of the form", async () => {
    mockApi({ "POST /organizations": apiError(500, "The database is locked.") });
    const { user } = openForm();
    await user.type(screen.getByLabelText("Name"), "Brightline");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is locked.");
  });

  it("shows that it is saving and can't be saved twice", async () => {
    let reply: (value: unknown) => void = () => {};
    mockApi({ "POST /organizations": () => new Promise((resolve) => (reply = resolve)) });
    const { user, onClose } = openForm();
    await user.type(screen.getByLabelText("Name"), "Brightline");
    await user.click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByRole("button", { name: "Saving" })).toBeDisabled();
    reply({ ...acme, id: 7, name: "Brightline" });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it("Cancel closes without saving", async () => {
    const { calls } = mockApi({});
    const { user, onClose } = openForm();
    await user.type(screen.getByLabelText("Name"), "Brightline");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });
});
