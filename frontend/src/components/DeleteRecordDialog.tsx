// Delete an organization, contact or deal, after saying what happens to its linked records
// (R14, R19, R23). The numbers come from the API's delete-impact.
import { useState } from "react";
import { useDeleteImpact, useDeleteRecord, type RecordKind } from "../api/hooks";
import type { DeleteImpact } from "../api/types";
import { plural } from "../lib/format";
import { ConfirmDialog } from "./ConfirmDialog";

const NOUN: Record<RecordKind, string> = { organizations: "organization", contacts: "contact", deals: "deal" };

interface Props {
  kind: RecordKind;
  record: { id: number; name: string } | null;
  onClose: () => void;
  onDeleted?: () => void;
}

/** What happens to the linked records, one line each. */
function effectsOf(kind: RecordKind, data: DeleteImpact): string[] {
  const deals = plural(data.deals ?? 0, "deal");
  const activities = plural(data.activities ?? 0, "activity", "activities");
  switch (kind) {
    case "organizations":
      return [`${deals} will be kept, with no organization.`];
    case "contacts":
      return [`${deals} will be kept, with no main contact.`, `${activities} will be kept, with no contact.`];
    case "deals":
      return [`${activities} will be kept, with no deal.`];
  }
}

export function DeleteRecordDialog({ kind, record, onClose, onDeleted }: Props) {
  const impact = useDeleteImpact(kind, record?.id ?? null);
  const remove = useDeleteRecord(kind);
  const [error, setError] = useState<string | null>(null);

  if (!record) return null;
  const close = () => {
    setError(null);
    remove.reset();
    onClose();
  };

  const data = impact.data;
  const noun = NOUN[kind];

  if (data && !data.can_delete) {
    return (
      <ConfirmDialog open title={`Can't delete ${record.name}`} alertOnly onClose={close}>
        <p>{data.message}</p>
      </ConfirmDialog>
    );
  }

  const effects = data ? effectsOf(kind, data) : [];

  return (
    <ConfirmDialog
      open
      title={`Delete ${noun} ${record.name}?`}
      confirmLabel={`Delete ${noun}`}
      busy={remove.isPending || !data}
      error={error ?? (impact.error ? impact.error.message : null)}
      onClose={close}
      onConfirm={() =>
        remove.mutate(record.id, {
          onSuccess: () => {
            close();
            onDeleted?.();
          },
          onError: (e) => setError(e.message),
        })
      }
    >
      {data ? (
        <>
          <p>This can't be undone.</p>
          <ul>
            {effects.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>Checking linked records</p>
      )}
    </ConfirmDialog>
  );
}
