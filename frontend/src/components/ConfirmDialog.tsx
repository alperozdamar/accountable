// A centered dialog that asks before deleting and says what happens to linked records.
import * as Dialog from "@radix-ui/react-dialog";
import { useRef, type ReactNode } from "react";
import { useReturnFocus } from "./useReturnFocus";

interface Props {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  /** When set, the action isn't allowed: the dialog explains why and only offers OK. */
  alertOnly?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm?: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = "Delete",
  alertOnly,
  busy,
  error,
  onConfirm,
  onClose,
}: Props) {
  const returnFocus = useReturnFocus(open);
  // Focus starts on the safe choice, Cancel or OK, never on Delete.
  const safeButton = useRef<HTMLButtonElement>(null);
  const focusSafeButton = (event: Event) => {
    event.preventDefault();
    safeButton.current?.focus();
  };
  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? null : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog"
          role="alertdialog"
          onOpenAutoFocus={focusSafeButton}
          onCloseAutoFocus={returnFocus}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div>{children}</div>
          </Dialog.Description>
          {error ? (
            <div className="form-error" role="alert">
              {error}
            </div>
          ) : null}
          <div className="dialog-actions">
            {alertOnly ? (
              <button type="button" className="btn btn-primary" onClick={onClose} ref={safeButton}>
                OK
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-plain" onClick={onClose} ref={safeButton}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
                  {busy ? "Deleting" : confirmLabel}
                </button>
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
