import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useDeal } from "../api/hooks";
import { ActivitySection } from "../components/ActivitySection";
import { AddedByRow } from "../components/AddedBy";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { LateLabel, StageLabel } from "../components/Labels";
import { PageHeader } from "../components/PageHeader";
import { RecordStatus } from "../components/RecordStatus";
import { DealFormPanel } from "../forms/DealForm";
import { dateMedium, money } from "../lib/format";
import { isOpen, stageColors } from "../lib/stages";

export function DealPage() {
  const id = Number(useParams().id);
  const { data: deal, error } = useDeal(id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!deal) return <RecordStatus error={error} noun="deal" back={{ to: "/deals", label: "Back to deals" }} />;

  return (
    <>
      <PageHeader
        title={deal.name}
        sub={deal.organization_name ?? "No organization"}
        crumb={
          <Link to="/deals" className="crumb">
            <ChevronLeft size={14} aria-hidden="true" />
            Deals
          </Link>
        }
      >
        <button type="button" className="btn btn-plain" onClick={() => setDeleting(true)}>
          Delete deal
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setEditing(true)}>
          Edit deal
        </button>
      </PageHeader>
      <div className="record">
        <div className="record-side">
          <section className="panel" aria-labelledby="details-heading">
            <h2 id="details-heading">Details</h2>
            <dl className="details">
              <div>
                <dt>Value</dt>
                <dd className="big">{money(deal.value)}</dd>
              </div>
              <div>
                <dt>Stage</dt>
                <dd>
                  <StageLabel stage={deal.stage} />
                </dd>
              </div>
              <div>
                <dt>Probability of close</dt>
                <dd>
                  <span className="num">{deal.probability}%</span>
                  <div className="meter" style={{ marginTop: 6 }} aria-hidden="true">
                    <i style={{ width: `${deal.probability}%`, background: stageColors(deal.stage).fill }} />
                  </div>
                </dd>
              </div>
              <div>
                <dt>Expected revenue</dt>
                <dd className="num">{money(deal.expected_revenue)}</dd>
              </div>
              <div>
                <dt>{isOpen(deal.stage) ? "Expected close date" : "Closed"}</dt>
                <dd className="num">
                  <span className={deal.late ? "late-date" : undefined}>{dateMedium(deal.close_date)}</span>
                  {deal.late ? <LateLabel /> : null}
                </dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>
                  {deal.organization_id ? (
                    <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Main contact</dt>
                <dd>
                  {deal.contact_id ? (
                    <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </dd>
              </div>
              <AddedByRow email={deal.created_by_email} createdAt={deal.created_at} />
            </dl>
          </section>
        </div>
        <div className="record-main">
          <ActivitySection activities={deal.timeline} link={{ deal_id: deal.id, label: deal.name }} hide="deal" />
        </div>
      </div>
      <DealFormPanel open={editing} deal={deal} onClose={() => setEditing(false)} />
      <DeleteRecordDialog
        kind="deals"
        record={deleting ? deal : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate("/deals")}
      />
    </>
  );
}
