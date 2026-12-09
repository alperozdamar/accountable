// A form panel that slides in from the right (Radix Dialog: focus trap, Escape, names).
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useReturnFocus } from "./useReturnFocus";

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function SidePanel({ open, title, onClose, children }: Props) {
  const returnFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="side-panel" aria-describedby={undefined} onCloseAutoFocus={returnFocus}>
          <header>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close">
              <X aria-hidden="true" />
            </Dialog.Close>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The body and the Save / Cancel footer of a side-panel form. */
export function PanelForm({
  onSubmit,
  onCancel,
  saving,
  saveLabel,
  error,
  children,
}: {
  onSubmit: (e?: React.BaseSyntheticEvent) => void;
  onCancel: () => void;
  saving: boolean;
  saveLabel: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="body">
        {error ? (
          <div className="form-error" role="alert">
            {error}
          </div>
        ) : null}
        {children}
      </div>
      <footer>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving" : saveLabel}
        </button>
        <button type="button" className="btn btn-plain" onClick={onCancel}>
          Cancel
        </button>
      </footer>
    </form>
  );
}
