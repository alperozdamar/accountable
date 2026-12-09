import { Pencil, Trash2 } from "lucide-react";

export function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${name}`} title="Edit">
        <Pencil aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn danger" onClick={onDelete} aria-label={`Delete ${name}`} title="Delete">
        <Trash2 aria-hidden="true" />
      </button>
    </>
  );
}
