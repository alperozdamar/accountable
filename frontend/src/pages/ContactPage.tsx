import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useContact } from "../api/hooks";
import { ActivitySection } from "../components/ActivitySection";
import { AddedByRow } from "../components/AddedBy";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { EmptyState } from "../components/EmptyState";
import { LateLabel, StageLabel, StatusLabel } from "../components/Labels";
import { PageHeader } from "../components/PageHeader";
import { RecordStatus } from "../components/RecordStatus";
import { ContactFormPanel } from "../forms/ContactForm";
import { DealFormPanel } from "../forms/DealForm";
import { dateMedium, money } from "../lib/format";

export function ContactPage() {
  const id = Number(useParams().id);
  const { data: contact, error } = useContact(id);
  const navigate = useNavigate();
  const [panel, setPanel] = useState<"edit" | "deal" | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!contact)
    return <RecordStatus error={error} noun="contact" back={{ to: "/contacts", label: "Back to contacts" }} />;
  const name = `${contact.first_name} ${contact.last_name}`;

  return (
    <>
      <PageHeader
        title={name}
        sub={[contact.job_title, contact.organization_name].filter(Boolean).join(", ")}
        crumb={
          <Link to="/contacts" className="crumb">
            <ChevronLeft size={14} aria-hidden="true" />
            Contacts
          </Link>
        }
      >
        <button type="button" className="btn btn-plain" onClick={() => setDeleting(true)}>
          Delete contact
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setPanel("edit")}>
          Edit contact
        </button>
      </PageHeader>
      <div className="record">
        <div className="record-side">
          <section className="panel" aria-labelledby="details-heading">
            <h2 id="details-heading">Details</h2>
            <dl className="details">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusLabel status={contact.status} />
                </dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>
                  <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                </dd>
              </div>
              <div>
                <dt>Job title</dt>
                <dd>{contact.job_title || <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>
                  {contact.email ? (
                    <a href={`mailto:${contact.email}`}>{contact.email}</a>
                  ) : (
                    <span className="muted">Not set</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd className="num">{contact.phone || <span className="muted">Not set</span>}</dd>
              </div>
              <AddedByRow email={contact.created_by_email} createdAt={contact.created_at} />
            </dl>
          </section>
          <section className="panel" aria-labelledby="deals-heading">
            <div className="panel-head">
              <h2 id="deals-heading">
                Deals <small>{contact.deals.length}</small>
              </h2>
              <button type="button" className="btn btn-plain" onClick={() => setPanel("deal")}>
                Add deal
              </button>
            </div>
            {contact.deals.length === 0 ? (
              <EmptyState small message="No deals yet." />
            ) : (
              <ul className="list" aria-label="Deals">
                {contact.deals.map((d) => (
                  <li key={d.id} style={{ gridTemplateColumns: "1fr auto" }}>
                    <div>
                      <Link to={`/deals/${d.id}`} className="t">
                        {d.name}
                      </Link>
                      <div className="m">
                        <span className="num">{money(d.value)}</span>, closes{" "}
                        <span className={d.late ? "late-date" : undefined}>{dateMedium(d.close_date)}</span>
                        {d.late ? <LateLabel /> : null}
                      </div>
                    </div>
                    <StageLabel stage={d.stage} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="record-main">
          <ActivitySection
            activities={contact.timeline}
            link={{ contact_id: contact.id, label: name }}
            hide="contact"
          />
        </div>
      </div>
      <ContactFormPanel open={panel === "edit"} contact={contact} onClose={() => setPanel(null)} />
      <DealFormPanel
        open={panel === "deal"}
        defaults={{ organization_id: contact.organization_id, contact_id: contact.id }}
        onClose={() => setPanel(null)}
      />
      <DeleteRecordDialog
        kind="contacts"
        record={deleting ? { id: contact.id, name } : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate("/contacts")}
      />
    </>
  );
}
