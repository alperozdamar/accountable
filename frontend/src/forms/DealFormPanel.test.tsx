import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiError, mockApi } from "../test/api";
import { contacts, deal, deals, organizations } from "../test/fixtures";
import { renderWithProviders } from "../test/render";
import { DealFormPanel } from "./DealForm";

const migration = deals[0];
const lists = { "GET /organizations": organizations, "GET /contacts": contacts };

function openPanel(props: Partial<Parameters<typeof DealFormPanel>[0]> = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  const view = renderWithProviders(<DealFormPanel open onClose={onClose} onSaved={onSaved} {...props} />);
  return { ...view, onClose, onSaved };
}

describe("DealFormPanel", () => {
  it("waits for organizations and contacts before showing the form", async () => {
    mockApi(lists);
    openPanel({ deal: migration });
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await screen.findByLabelText("Organization (optional)")).toHaveValue("1");
    expect(screen.getByRole("dialog", { name: "Edit deal" })).toBeInTheDocument();
    expect(screen.getByLabelText("Main contact (optional)")).toHaveValue("1");
    expect(screen.getByLabelText("Value in US dollars")).toHaveValue("48500");
  });

  it("keeps a deal with no organization or contact unlinked", async () => {
    const walkIn = deal({ id: 5, name: "Walk-in" });
    const { sent } = mockApi({ ...lists, "PUT /deals/:id": walkIn });
    const { user, onClose } = openPanel({ deal: walkIn });
    expect(await screen.findByLabelText("Organization (optional)")).toHaveValue("");
    expect(screen.getByLabelText("Main contact (optional)")).toHaveValue("");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/deals/5")[0].body).toMatchObject({ organization_id: null, contact_id: null });
  });

  it("adds a deal with the defaults it was opened with", async () => {
    const created = { ...migration, id: 8, name: "Pilot" };
    const { sent } = mockApi({ ...lists, "POST /deals": created });
    const { user, onClose, onSaved } = openPanel({ defaults: { organization_id: 2, contact_id: 3 } });
    expect(screen.getByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
    await user.type(await screen.findByLabelText("Name"), "Pilot");
    await user.type(screen.getByLabelText("Value in US dollars"), "$5,000");
    await user.type(screen.getByLabelText("Expected close date"), "2027-02-28");
    await user.click(screen.getByRole("button", { name: "Add deal" }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("POST", "/deals")[0].body).toEqual({
      name: "Pilot",
      organization_id: 2,
      contact_id: 3,
      stage: "new",
      value: 5000,
      probability: 10,
      close_date: "2027-02-28",
    });
    expect(onSaved).toHaveBeenCalledWith(created);
  });

  it("saves an edited deal with a PUT", async () => {
    const { sent } = mockApi({ ...lists, "PUT /deals/:id": (body: object) => ({ ...migration, ...body }) });
    const { user, onClose } = openPanel({ deal: migration });
    await user.selectOptions(await screen.findByLabelText("Organization (optional)"), "No organization");
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent("PUT", "/deals/1")[0].body).toMatchObject({ organization_id: null, contact_id: 1 });
  });

  it("refuses a value over a billion dollars and a probability over 100", async () => {
    const { sent } = mockApi(lists);
    const { user } = openPanel({ deal: migration });
    const value = await screen.findByLabelText("Value in US dollars");
    await user.clear(value);
    await user.type(value, "2000000000");
    await user.clear(screen.getByLabelText("Probability of close (%)"));
    await user.type(screen.getByLabelText("Probability of close (%)"), "120");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Values go up to $1,000,000,000")).toBeInTheDocument();
    expect(screen.getByLabelText("Probability of close (%)")).toHaveAccessibleDescription(
      "Enter a probability from 0 to 100",
    );
    expect(sent("PUT", "/deals")).toHaveLength(0);
  });

  it("shows a field-named server error beside that field", async () => {
    mockApi({ ...lists, "PUT /deals/:id": apiError(422, "contact_id: That contact isn't at this organization") });
    const { user, onClose } = openPanel({ deal: migration });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByText("That contact isn't at this organization")).toBeInTheDocument();
    expect(screen.getByLabelText("Main contact (optional)")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows any other server error at the top of the form", async () => {
    mockApi({ ...lists, "PUT /deals/:id": apiError(404, "That deal was deleted.") });
    const { user } = openPanel({ deal: migration });
    await user.click(await screen.findByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That deal was deleted.");
  });

  it("Cancel closes without saving", async () => {
    const { sent } = mockApi(lists);
    const { user, onClose } = openPanel();
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(sent("POST", "/deals")).toHaveLength(0);
  });
});
