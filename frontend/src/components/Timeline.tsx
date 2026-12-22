// A record's activities, newest first, with stage changes shown smaller (R18, R22, R36, R37).
import { ArrowRight, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { Link } from "react-router";
import type { Activity } from "../api/types";
import { dateShort, isoDay, when } from "../lib/format";
import { ACTIVITY_LABELS } from "../lib/stages";
import { AddedByInline } from "./AddedBy";
import { EmptyState } from "./EmptyState";
import { StageLabel } from "./Labels";

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRight };

export function TypeIcon({ type }: { type: Activity["type"] }) {
  const Icon = ICONS[type];
  return (
    <span className="type-icon" title={ACTIVITY_LABELS[type]}>
      <Icon aria-hidden="true" />
      <span className="sr-only">{ACTIVITY_LABELS[type]}</span>
    </span>
  );
}

export function FollowUpBadge({ activity }: { activity: Activity }) {
  if (!activity.follow_up_date) return null;
  const date = dateShort(activity.follow_up_date);
  if (activity.follow_up_done) return <span className="due done">Done, {date}</span>;
  if (activity.follow_up_date < isoDay()) return <span className="due over">Overdue, {date}</span>;
  return <span className="due soon">Due {date}</span>;
}

/** Where an activity belongs: its contact and deal, as links. */
export function ActivityLinks({
  activity,
  hide,
  showOrganization = false,
}: {
  activity: Activity;
  hide?: "contact" | "deal";
  /** On the dashboard, where nothing else says which company it's about. */
  showOrganization?: boolean;
}) {
  const parts = [];
  if (hide !== "contact" && activity.contact_id && activity.contact_name) {
    parts.push(
      <Link key="c" to={`/contacts/${activity.contact_id}`}>
        {activity.contact_name}
      </Link>,
    );
  }
  if (showOrganization && activity.organization_id && activity.organization_name) {
    parts.push(
      <Link key="o" to={`/organizations/${activity.organization_id}`}>
        {activity.organization_name}
      </Link>,
    );
  }
  if (hide !== "deal") {
    if (activity.deal_id && activity.deal_name) {
      parts.push(
        <Link key="d" to={`/deals/${activity.deal_id}`}>
          {activity.deal_name}
        </Link>,
      );
    } else if (activity.deal_deleted && activity.deal_name) {
      parts.push(<span key="d">deleted deal: {activity.deal_name}</span>);
    }
  }
  if (parts.length === 0) return null;
  return <span>{parts.flatMap((p, i) => (i === 0 ? [p] : [<span key={`s${i}`}>, </span>, p]))}</span>;
}

interface Props {
  activities: Activity[];
  hide: "contact" | "deal";
  onEdit: (a: Activity) => void;
  onDelete: (a: Activity) => void;
  onLog: () => void;
}

export function Timeline({ activities, hide, onEdit, onDelete, onLog }: Props) {
  if (activities.length === 0) {
    return (
      <EmptyState
        small
        message="No activity yet."
        action={
          <button type="button" className="link-btn" onClick={onLog} style={{ marginTop: 8 }}>
            Log activity
          </button>
        }
      />
    );
  }
  return (
    <ol className="timeline" aria-label="Timeline">
      {activities.map((a) =>
        a.type === "stage_change" ? (
          <li key={a.id} className="system">
            <TypeIcon type={a.type} />
            <div>
              <div className="desc">
                <span>{a.description}</span>
                {a.from_stage && a.to_stage ? (
                  <span aria-hidden="true" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                    <StageLabel stage={a.from_stage} />
                    <ArrowRight size={12} />
                    <StageLabel stage={a.to_stage} />
                  </span>
                ) : null}
              </div>
              <div className="meta">
                <ActivityLinks activity={a} hide={hide} />
              </div>
            </div>
            <div className="side-col">
              <span className="when">{when(a.occurred_at)}</span>
              <AddedByInline email={a.created_by_email} />
            </div>
          </li>
        ) : (
          <li key={a.id}>
            <TypeIcon type={a.type} />
            <div>
              <div className="desc">{a.description}</div>
              <div className="meta">
                <ActivityLinks activity={a} hide={hide} />
                <FollowUpBadge activity={a} />
              </div>
            </div>
            <div className="side-col">
              <span className="when">{when(a.occurred_at)}</span>
              <AddedByInline email={a.created_by_email} />
              <div className="row-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onEdit(a)}
                  aria-label={`Edit activity: ${a.description.slice(0, 40)}`}
                >
                  <Pencil aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => onDelete(a)}
                  aria-label={`Delete activity: ${a.description.slice(0, 40)}`}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </div>
          </li>
        ),
      )}
    </ol>
  );
}
