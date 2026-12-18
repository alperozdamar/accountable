import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { SidePanel } from "./SidePanel";

type DialogProps = Partial<Parameters<typeof ConfirmDialog>[0]>;

/** A button that opens the dialog, so focus has somewhere to come back to. */
function Opener(props: DialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Delete deal
      </button>
      <ConfirmDialog title="Delete this deal?" open={open} onClose={() => setOpen(false)} {...props}>
        Its activities stay on the contact.
      </ConfirmDialog>
    </>
  );
}

async function openDialog(props: DialogProps = {}) {
  const user = userEvent.setup();
  render(<Opener {...props} />);
  await user.click(screen.getByRole("button", { name: "Delete deal" }));
  return user;
}

describe("ConfirmDialog", () => {
  it("explains what happens and starts focus on Cancel", async () => {
    await openDialog();
    const dialog = screen.getByRole("alertdialog", { name: "Delete this deal?" });
    expect(dialog).toHaveAccessibleDescription("Its activities stay on the contact.");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  });

  it("Delete calls onConfirm", async () => {
    const onConfirm = vi.fn();
    const user = await openDialog({ onConfirm });
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("uses the given confirm label", async () => {
    await openDialog({ confirmLabel: "Remove" });
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
  });

  it("shows that it is deleting and can't be pressed twice", async () => {
    await openDialog({ busy: true });
    expect(screen.getByRole("button", { name: "Deleting" })).toBeDisabled();
  });

  it("shows an error from the delete", async () => {
    await openDialog({ error: "That deal was already deleted." });
    expect(screen.getByRole("alert")).toHaveTextContent("That deal was already deleted.");
  });

  it("offers only OK when the action isn't allowed", async () => {
    const user = await openDialog({ alertOnly: true });
    expect(screen.getByRole("button", { name: "OK" })).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("Cancel closes and returns focus to the button that opened it", async () => {
    const onConfirm = vi.fn();
    const user = await openDialog({ onConfirm });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete deal" })).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("Escape closes it", async () => {
    const user = await openDialog();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete deal" })).toHaveFocus();
  });
});

describe("SidePanel", () => {
  function PanelOpener() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Add note
        </button>
        <SidePanel open={open} title="Add note" onClose={() => setOpen(false)}>
          <p>Form goes here</p>
        </SidePanel>
      </>
    );
  }

  it("opens with its title and closes from the Close button, returning focus", async () => {
    const user = userEvent.setup();
    render(<PanelOpener />);
    await user.click(screen.getByRole("button", { name: "Add note" }));
    expect(screen.getByRole("dialog", { name: "Add note" })).toHaveTextContent("Form goes here");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add note" })).toHaveFocus();
  });

  it("closes on Escape when nothing had focus before it opened", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(
      <SidePanel open={false} title="Edit" onClose={onClose}>
        <p>Form</p>
      </SidePanel>,
    );
    rerender(
      <SidePanel open title="Edit" onClose={onClose}>
        <p>Form</p>
      </SidePanel>,
    );
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
    rerender(
      <SidePanel open={false} title="Edit" onClose={onClose}>
        <p>Form</p>
      </SidePanel>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
