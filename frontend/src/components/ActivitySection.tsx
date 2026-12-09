// The timeline panel on a contact's or deal's page: log, edit and delete activities.
import { useState } from "react";
import { useDeleteRecord } from "../api/hooks";
import type { Activity } from "../api/types";
import { ActivityFormPanel } from "../forms/ActivityForm";
import { ConfirmDialog } from "./ConfirmDialog";
import { Timeline } from "./Timeline";

interface Props {
  activities: Activity[];
  link: { contact_id?: number | null; deal_id?: number | null; label: string };
  hide: "contact" | "deal";
}

export function ActivitySection({ activities, link, hide }: Props) {
  const [panel, setPanel] = useState<{ activity: Activity | null } | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const remove = useDeleteRecord("activities");

  return (
    <section className="panel" aria-labelledby="timeline-heading">
      <div className="panel-head">
        <h2 id="timeline-heading">
          Timeline <small>newest first</small>
        </h2>
        <button type="button" className="btn btn-primary" onClick={() => setPanel({ activity: null })}>
          Log activity
        </button>
      </div>
      <Timeline
        activities={activities}
        hide={hide}
        onLog={() => setPanel({ activity: null })}
        onEdit={(a) => setPanel({ activity: a })}
        onDelete={(a) => setDeleting(a)}
      />
      <ActivityFormPanel open={panel !== null} activity={panel?.activity} link={link} onClose={() => setPanel(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete activity?"
        confirmLabel="Delete activity"
        busy={remove.isPending}
        error={remove.error?.message}
        onClose={() => {
          remove.reset();
          setDeleting(null);
        }}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      >
        <p>“{deleting?.description.slice(0, 120)}” will be removed from every timeline. This can't be undone.</p>
      </ConfirmDialog>
    </section>
  );
}
