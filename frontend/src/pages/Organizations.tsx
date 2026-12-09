import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { columnHelper, DataTable } from "../components/DataTable";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { OrganizationFormPanel } from "../forms/OrganizationForm";
import { money } from "../lib/format";

const col = columnHelper<Organization>();
const columns = col.columns([
  col.accessor("name", { header: "Name", cell: (c) => <span className="primary">{c.getValue()}</span> }),
  col.accessor("industry", { header: "Industry" }),
  col.accessor("website", {
    header: "Website",
    cell: (c) => (c.getValue() ? c.getValue().replace(/^https?:\/\//, "") : ""),
  }),
  col.accessor("contact_count", { header: "Contacts", meta: { numeric: true, noSearch: true } }),
  col.accessor("open_deal_count", { header: "Open deals", meta: { numeric: true, noSearch: true } }),
  col.accessor("open_value", {
    header: "Open pipeline",
    cell: (c) => money(c.getValue()),
    meta: { numeric: true, noSearch: true },
  }),
]);

export function Organizations() {
  const { data, isLoading, error } = useOrganizations();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<{ org: Organization | null } | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  return (
    <>
      <PageHeader title="Organizations" sub="The companies you do business with">
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ org: null })}>
          <Plus aria-hidden="true" />
          Add organization
        </button>
      </PageHeader>
      <section className="panel">
        {isLoading ? (
          <p className="loading">Loading organizations</p>
        ) : error ? (
          <p className="form-error">{error.message}</p>
        ) : (
          <DataTable
            data={data ?? []}
            columns={columns}
            label="Organizations"
            searchPlaceholder="Search organizations"
            initialSort={{ id: "name", desc: false }}
            getRowId={(o) => String(o.id)}
            onRowClick={(o) => navigate(`/organizations/${o.id}`)}
            rowActions={(o) => (
              <RowActions name={o.name} onEdit={() => setEditing({ org: o })} onDelete={() => setDeleting(o)} />
            )}
            empty={
              <EmptyState
                message="No organizations yet."
                action={
                  <button type="button" className="btn btn-primary" onClick={() => setEditing({ org: null })}>
                    Add organization
                  </button>
                }
              />
            }
          />
        )}
      </section>
      <OrganizationFormPanel open={editing !== null} organization={editing?.org} onClose={() => setEditing(null)} />
      <DeleteRecordDialog kind="organizations" record={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
