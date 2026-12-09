import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useContacts } from "../api/hooks";
import type { Contact } from "../api/types";
import { columnHelper, DataTable } from "../components/DataTable";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { EmptyState } from "../components/EmptyState";
import { StatusLabel } from "../components/Labels";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { ContactFormPanel } from "../forms/ContactForm";
import { CONTACT_STATUSES, type ContactStatus } from "../lib/stages";

const col = columnHelper<Contact>();
export const contactColumns = col.columns([
  col.accessor((c) => `${c.first_name} ${c.last_name}`, {
    id: "name",
    header: "Name",
    cell: (c) => <span className="primary">{c.getValue()}</span>,
  }),
  col.accessor("organization_name", { header: "Organization", meta: { maxWidth: 180 } }),
  col.accessor("job_title", { header: "Job title", meta: { maxWidth: 170 } }),
  col.accessor("email", { header: "Email", meta: { maxWidth: 230 } }),
  col.accessor("phone", { header: "Phone", meta: { numeric: false } }),
  col.accessor("status", {
    header: "Status",
    cell: (c) => <StatusLabel status={c.getValue()} />,
    sortFn: (a, b) => CONTACT_STATUSES.indexOf(a.original.status) - CONTACT_STATUSES.indexOf(b.original.status),
  }),
]);

const FILTERS: { value: ContactStatus | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Leads" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customers" },
];

/** The status filter with a count for each status (R17). */
export function StatusFilter({
  contacts,
  value,
  onChange,
}: {
  contacts: Contact[];
  value: ContactStatus | "all";
  onChange: (v: ContactStatus | "all") => void;
}) {
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: contacts.length, lead: 0, qualified: 0, customer: 0 };
    for (const c of contacts) result[c.status] += 1;
    return result;
  }, [contacts]);
  return (
    <div className="filters" role="group" aria-label="Filter by status">
      {FILTERS.map((f) => (
        <button key={f.value} type="button" aria-pressed={value === f.value} onClick={() => onChange(f.value)}>
          {f.label}
          <span className="count">{counts[f.value]}</span>
        </button>
      ))}
    </div>
  );
}

/** The contacts table with its status filter; the search works together with the filter. */
export function ContactsTable({
  contacts,
  status,
  onStatusChange,
  onOpen,
  onEdit,
  onDelete,
  onAdd,
}: {
  contacts: Contact[];
  status: ContactStatus | "all";
  onStatusChange: (s: ContactStatus | "all") => void;
  onOpen: (c: Contact) => void;
  onEdit: (c: Contact) => void;
  onDelete: (c: Contact) => void;
  onAdd: () => void;
}) {
  const shown = useMemo(
    () => (status === "all" ? contacts : contacts.filter((c) => c.status === status)),
    [contacts, status],
  );
  return (
    <DataTable
      data={shown}
      columns={contactColumns}
      label="Contacts"
      searchPlaceholder="Search contacts"
      initialSort={{ id: "name", desc: false }}
      getRowId={(c) => String(c.id)}
      onRowClick={onOpen}
      toolbar={<StatusFilter contacts={contacts} value={status} onChange={onStatusChange} />}
      noMatches={status === "all" ? "Nothing matches your search." : "No contacts with this status match."}
      rowActions={(c) => (
        <RowActions name={`${c.first_name} ${c.last_name}`} onEdit={() => onEdit(c)} onDelete={() => onDelete(c)} />
      )}
      empty={
        contacts.length === 0 ? (
          <EmptyState
            message="No contacts yet."
            action={
              <button type="button" className="btn btn-primary" onClick={onAdd}>
                Add contact
              </button>
            }
          />
        ) : undefined
      }
    />
  );
}

export function Contacts() {
  const { data, isLoading, error } = useContacts();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (CONTACT_STATUSES as readonly string[]).includes(params.get("status") ?? "")
    ? (params.get("status") as ContactStatus)
    : "all";
  const [editing, setEditing] = useState<{ contact: Contact | null } | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  return (
    <>
      <PageHeader title="Contacts" sub="Leads, qualified contacts and customers">
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ contact: null })}>
          <Plus aria-hidden="true" />
          Add contact
        </button>
      </PageHeader>
      <section className="panel">
        {isLoading ? (
          <p className="loading">Loading contacts</p>
        ) : error ? (
          <p className="form-error">{error.message}</p>
        ) : (
          <ContactsTable
            contacts={data ?? []}
            status={status}
            onStatusChange={(s) => setParams(s === "all" ? {} : { status: s }, { replace: true })}
            onOpen={(c) => navigate(`/contacts/${c.id}`)}
            onEdit={(c) => setEditing({ contact: c })}
            onDelete={(c) => setDeleting(c)}
            onAdd={() => setEditing({ contact: null })}
          />
        )}
      </section>
      <ContactFormPanel open={editing !== null} contact={editing?.contact} onClose={() => setEditing(null)} />
      <DeleteRecordDialog
        kind="contacts"
        record={deleting ? { id: deleting.id, name: `${deleting.first_name} ${deleting.last_name}` } : null}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
