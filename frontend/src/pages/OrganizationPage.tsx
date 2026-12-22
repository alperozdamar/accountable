import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useOrganization } from "../api/hooks";
import { AddedByRow } from "../components/AddedBy";
import { DeleteRecordDialog } from "../components/DeleteRecordDialog";
import { EmptyState } from "../components/EmptyState";
import { LateLabel, StageLabel, StatusLabel } from "../components/Labels";
import { PageHeader } from "../components/PageHeader";
import { RecordStatus } from "../components/RecordStatus";
import { ContactFormPanel } from "../forms/ContactForm";
import { DealFormPanel } from "../forms/DealForm";
import { OrganizationFormPanel } from "../forms/OrganizationForm";
import { dateMedium, money, plural } from "../lib/format";

export function OrganizationPage() {
  const id = Number(useParams().id);
  const { data: org, error } = useOrganization(id);
  const navigate = useNavigate();
  const [panel, setPanel] = useState<"edit" | "contact" | "deal" | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!org)
    return (
      <RecordStatus error={error} noun="organization" back={{ to: "/organizations", label: "Back to organizations" }} />
    );

  const website =
    org.website && /^https?:\/\//i.test(org.website) ? org.website : org.website ? `https://${org.website}` : "";

  return (
    <>
      <PageHeader
        title={org.name}
        sub={org.industry || "Organization"}
        crumb={
          <Link to="/organizations" className="crumb">
            <ChevronLeft size={14} aria-hidden="true" />
            Organizations
          </Link>
        }
      >
        <button type="button" className="btn btn-plain" onClick={() => setDeleting(true)}>
          Delete organization
        </button>
        <button type="button" className="btn btn-primary" onClick={() => setPanel("edit")}>
          Edit organization
        </button>
      </PageHeader>
      <div className="record">
        <div className="record-side">
          <section className="panel" aria-labelledby="details-heading">
            <h2 id="details-heading">Details</h2>
            <dl className="details">
              <div>
                <dt>Open pipeline</dt>
                <dd className="big">{money(org.open_value)}</dd>
                <dd className="muted">{plural(org.open_deal_count, "open deal")}</dd>
              </div>
              <div>
                <dt>Industry</dt>
                <dd>{org.industry || <span className="muted">Not set</span>}</dd>
              </div>
              <div>
                <dt>Website</dt>
                <dd>
                  {website ? (
                    <a href={website} target="_blank" rel="noreferrer noopener">
                      {org.website.replace(/^https?:\/\//i, "")}
                    </a>
                  ) : (
                    <span className="muted">Not set</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Notes</dt>
                <dd className="notes">{org.notes || <span className="muted">No notes</span>}</dd>
              </div>
              <AddedByRow email={org.created_by_email} createdAt={org.created_at} />
            </dl>
          </section>
        </div>
        <div className="record-main">
          <section className="panel" aria-labelledby="contacts-heading">
            <div className="panel-head">
              <h2 id="contacts-heading">
                Contacts <small>{org.contacts.length}</small>
              </h2>
              <button type="button" className="btn btn-plain" onClick={() => setPanel("contact")}>
                Add contact
              </button>
            </div>
            {org.contacts.length === 0 ? (
              <EmptyState small message="No contacts yet." />
            ) : (
              <table className="data mini-table" aria-label="Contacts">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Job title</th>
                    <th>Email</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {org.contacts.map((c) => (
                    <tr key={c.id} onClick={() => navigate(`/contacts/${c.id}`)}>
                      <td>
                        <Link className="cell-link primary" to={`/contacts/${c.id}`}>
                          {c.first_name} {c.last_name}
                        </Link>
                      </td>
                      <td>{c.job_title}</td>
                      <td>{c.email}</td>
                      <td>
                        <StatusLabel status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section className="panel" aria-labelledby="deals-heading">
            <div className="panel-head">
              <h2 id="deals-heading">
                Deals <small>{org.deals.length}</small>
              </h2>
              <button type="button" className="btn btn-plain" onClick={() => setPanel("deal")}>
                Add deal
              </button>
            </div>
            {org.deals.length === 0 ? (
              <EmptyState small message="No deals yet." />
            ) : (
              <table className="data mini-table" aria-label="Deals">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Stage</th>
                    <th className="right">Value</th>
                    <th className="right">Close date</th>
                  </tr>
                </thead>
                <tbody>
                  {org.deals.map((d) => (
                    <tr key={d.id} onClick={() => navigate(`/deals/${d.id}`)}>
                      <td>
                        <Link className="cell-link primary" to={`/deals/${d.id}`}>
                          {d.name}
                        </Link>
                      </td>
                      <td>
                        <StageLabel stage={d.stage} />
                      </td>
                      <td className="num">{money(d.value)}</td>
                      <td className="num">
                        {d.late ? (
                          <>
                            <span className="late-date">{dateMedium(d.close_date)}</span>
                            <LateLabel />
                          </>
                        ) : (
                          dateMedium(d.close_date)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
      <OrganizationFormPanel open={panel === "edit"} organization={org} onClose={() => setPanel(null)} />
      <ContactFormPanel open={panel === "contact"} organizationId={org.id} onClose={() => setPanel(null)} />
      <DealFormPanel open={panel === "deal"} defaults={{ organization_id: org.id }} onClose={() => setPanel(null)} />
      <DeleteRecordDialog
        kind="organizations"
        record={deleting ? org : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate("/organizations")}
      />
    </>
  );
}
