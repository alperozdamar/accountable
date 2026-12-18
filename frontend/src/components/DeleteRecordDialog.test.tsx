import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RecordKind } from "../api/hooks";
import { apiError, mockApi } from "../test/api";
import { renderWithProviders } from "../test/render";
import { DeleteRecordDialog } from "./DeleteRecordDialog";

const record = { id: 7, name: "Globex" };

function openDialog(kind: RecordKind) {
  const onClose = vi.fn();
  const onDeleted = vi.fn();
  const { user } = renderWithProviders(
    <DeleteRecordDialog kind={kind} record={record} onClose={onClose} onDeleted={onDeleted} />,
  );
  return { user, onClose, onDeleted };
}

describe("delete record dialog", () => {
  it("shows nothing when no record is chosen", () => {
    mockApi({});
    renderWithProviders(<DeleteRecordDialog kind="deals" record={null} onClose={() => {}} />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("says an organization's deals are kept", async () => {
    mockApi({ "GET /organizations/:id/delete-impact": { can_delete: true, message: null, contacts: 0, deals: 3 } });
    openDialog("organizations");
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization Globex?" });
    expect(await within(dialog).findByText("3 deals will be kept, with no organization.")).toBeInTheDocument();
    expect(within(dialog).getByText("This can't be undone.")).toBeInTheDocument();
  });

  it("says a contact's deals and activities are kept", async () => {
    mockApi({ "GET /contacts/:id/delete-impact": { can_delete: true, message: null, deals: 1, activities: 1 } });
    openDialog("contacts");
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact Globex?" });
    expect(await within(dialog).findByText("1 deal will be kept, with no main contact.")).toBeInTheDocument();
    expect(within(dialog).getByText("1 activity will be kept, with no contact.")).toBeInTheDocument();
  });

  it("says a deal's activities are kept, counting none when the API leaves the count out", async () => {
    mockApi({ "GET /deals/:id/delete-impact": { can_delete: true, message: null } });
    openDialog("deals");
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal Globex?" });
    expect(await within(dialog).findByText("0 activities will be kept, with no deal.")).toBeInTheDocument();
  });

  it("waits for the linked records before allowing the delete", async () => {
    mockApi({ "GET /deals/:id/delete-impact": { can_delete: true, message: null, activities: 0 } });
    openDialog("deals");
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Checking linked records")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Deleting" })).toBeDisabled();
    expect(await within(dialog).findByRole("button", { name: "Delete deal" })).toBeEnabled();
  });

  it("explains why an organization with contacts can't be deleted, and only offers OK", async () => {
    const message = "Acme has 2 contacts. Move or delete them first.";
    const api = mockApi({ "GET /organizations/:id/delete-impact": { can_delete: false, message, contacts: 2 } });
    const { user, onClose, onDeleted } = openDialog("organizations");
    const dialog = await screen.findByRole("alertdialog", { name: "Can't delete Globex" });
    expect(within(dialog).getByText(message)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "OK" }));
    expect(onClose).toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(api.sent("DELETE", "/")).toHaveLength(0);
  });

  it("deletes the record when confirmed, then closes", async () => {
    const api = mockApi({
      "GET /contacts/:id/delete-impact": { can_delete: true, message: null, deals: 0, activities: 0 },
      "DELETE /contacts/:id": undefined,
    });
    const { user, onClose, onDeleted } = openDialog("contacts");
    await user.click(await screen.findByRole("button", { name: "Delete contact" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalled());
    expect(onClose).toHaveBeenCalled();
    expect(api.sent("DELETE", "/contacts/7")).toHaveLength(1);
  });

  it("does nothing when cancelled", async () => {
    const api = mockApi({ "GET /deals/:id/delete-impact": { can_delete: true, message: null, activities: 4 } });
    const { user, onClose } = openDialog("deals");
    await screen.findByText("4 activities will be kept, with no deal.");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
    expect(api.sent("DELETE", "/")).toHaveLength(0);
  });

  it("shows the server's message when the delete fails", async () => {
    mockApi({
      "GET /deals/:id/delete-impact": { can_delete: true, message: null, activities: 0 },
      "DELETE /deals/:id": apiError(409, "This deal changed while you were looking at it."),
    });
    const { user, onClose, onDeleted } = openDialog("deals");
    await user.click(await screen.findByRole("button", { name: "Delete deal" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This deal changed while you were looking at it.");
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows an error when the linked records can't be checked", async () => {
    mockApi({ "GET /organizations/:id/delete-impact": apiError(500, "The database is unavailable.") });
    openDialog("organizations");
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
    expect(screen.getByRole("button", { name: "Deleting" })).toBeDisabled();
  });
});
