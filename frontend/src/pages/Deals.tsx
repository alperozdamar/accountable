import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { columnHelper, DataTable } from "../components/DataTable";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { EmptyState } from "../components/EmptyState";
import { LateLabel, StageLabel } from "../components/Labels";
import { PageHeader } from "../components/PageHeader";
import { RowActions } from "../components/RowActions";
import { DealFormPanel } from "../forms/DealForm";
import { dateMedium, money } from "../lib/format";
import { STAGES, STAGE_LABELS, type Stage } from "../lib/stages";

const col = columnHelper<Deal>();
export const dealColumns = col.columns([
  col.accessor("name", {
    header: "Name",
    cell: (c) => <span className="primary">{c.getValue()}</span>,
    meta: { maxWidth: 176 },
  }),
  col.accessor((d) => d.organization_name ?? "", {
    id: "organization",
    header: "Organization",
    meta: { maxWidth: 128 },
    cell: (c) =>
      c.row.original.organization_id ? (
        <Link
          className="cell-link"
          to={`/organizations/${c.row.original.organization_id}`}
          onClick={(e) => e.stopPropagation()}
        >
          {c.getValue()}
        </Link>
      ) : (
        <span className="muted">None</span>
      ),
  }),
  col.accessor((d) => d.contact_name ?? "", {
    id: "contact",
    header: "Contact",
    meta: { maxWidth: 120 },
    cell: (c) =>
      c.row.original.contact_id ? (
        <Link className="cell-link" to={`/contacts/${c.row.original.contact_id}`} onClick={(e) => e.stopPropagation()}>
          {c.getValue()}
        </Link>
      ) : (
        <span className="muted">None</span>
      ),
  }),
  col.accessor((d) => STAGE_LABELS[d.stage], {
    id: "stage",
    header: "Stage",
    cell: (c) => <StageLabel stage={c.row.original.stage} />,
    sortFn: (a, b) => STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage),
  }),
  col.accessor("value", { header: "Value", cell: (c) => money(c.getValue()), meta: { numeric: true, noSearch: true } }),
  col.accessor("probability", {
    header: "Probability",
    cell: (c) => `${c.getValue()}%`,
    meta: { numeric: true, noSearch: true },
  }),
  col.accessor("expected_revenue", {
    header: "Expected revenue",
    cell: (c) => money(c.getValue()),
    meta: { numeric: true, noSearch: true },
  }),
  col.accessor("close_date", {
    header: "Close date",
    cell: (c) =>
      c.row.original.late ? (
        <span>
          <span className="late-date">{dateMedium(c.getValue())}</span>
          <LateLabel />
        </span>
      ) : (
        dateMedium(c.getValue())
      ),
    meta: { numeric: true, noSearch: true },
  }),
]);

export function Deals() {
  const { data, isLoading, error } = useDeals();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const stage = (STAGES as readonly string[]).includes(params.get("stage") ?? "")
    ? (params.get("stage") as Stage)
    : null;
  const [editing, setEditing] = useState<{ deal: Deal | null } | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const shown = useMemo(() => (stage ? all.filter((d) => d.stage === stage) : all), [all, stage]);

  const filter = (
    <div className="filters" role="group" aria-label="Filter by stage">
      <button type="button" aria-pressed={stage === null} onClick={() => setParams({}, { replace: true })}>
        All <span className="count">{all.length}</span>
      </button>
      {STAGES.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={stage === s}
          onClick={() => setParams({ stage: s }, { replace: true })}
        >
          {STAGE_LABELS[s]} <span className="count">{all.filter((d) => d.stage === s).length}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Deals" sub="Every potential sale, open and closed">
        <button type="button" className="btn btn-primary" onClick={() => setEditing({ deal: null })}>
          <Plus aria-hidden="true" />
          Add deal
        </button>
      </PageHeader>
      <section className="panel">
        {isLoading ? (
          <p className="loading">Loading deals</p>
        ) : error ? (
          <p className="form-error">{error.message}</p>
        ) : (
          <DataTable
            data={shown}
            columns={dealColumns}
            label="Deals"
            searchPlaceholder="Search deals"
            initialSort={{ id: "stage", desc: false }}
            getRowId={(d) => String(d.id)}
            onRowClick={(d) => navigate(`/deals/${d.id}`)}
            toolbar={filter}
            rowActions={(d) => (
              <RowActions name={d.name} onEdit={() => setEditing({ deal: d })} onDelete={() => setDeleting(d)} />
            )}
            empty={
              all.length === 0 ? (
                <EmptyState
                  message="No deals yet."
                  action={
                    <button type="button" className="btn btn-primary" onClick={() => setEditing({ deal: null })}>
                      Add deal
                    </button>
                  }
                />
              ) : undefined
            }
            noMatches={stage ? `No ${STAGE_LABELS[stage]} deals match.` : "Nothing matches your search."}
          />
        )}
      </section>
      <DealFormPanel open={editing !== null} deal={editing?.deal} onClose={() => setEditing(null)} />
      <DeleteRecordDialog kind="deals" record={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
