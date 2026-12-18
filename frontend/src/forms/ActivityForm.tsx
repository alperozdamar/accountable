import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, Phone, StickyNote } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useSaveActivity } from "../api/hooks";
import type { Activity, ActivityInput } from "../api/types";
import { PanelForm, SidePanel } from "../components/SidePanel";
import { isoMinute } from "../lib/format";
import { ACTIVITY_LABELS, ACTIVITY_TYPES, type ActivityType } from "../lib/stages";
import { Field } from "./Field";
import { applyServerError } from "./serverErrors";

const ICONS: Record<ActivityType, typeof Phone> = { note: StickyNote, call: Phone, email: Mail };

const schema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  description: z.string().trim().min(1, "Describe what happened").max(10000, "Keep it under 10,000 characters"),
  occurred_at: z.string().min(1, "Choose when it happened"),
  follow_up_date: z.string(),
  follow_up_done: z.boolean(),
});
type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  /** The activity being edited, or none to log a new one. */
  activity?: Activity | null;
  /** What a new activity is linked to. */
  link?: { contact_id?: number | null; deal_id?: number | null; label: string };
  onClose: () => void;
}

export function ActivityFormPanel({ open, activity, link, onClose }: Props) {
  return (
    <SidePanel open={open} title={activity ? "Edit activity" : "Log activity"} onClose={onClose}>
      <ActivityForm activity={activity} link={link} onClose={onClose} />
    </SidePanel>
  );
}

type Link = Props["link"];

function initialValues(activity: Activity | null | undefined): Values {
  return {
    type: activity && activity.type !== "stage_change" ? activity.type : "call",
    description: activity?.description ?? "",
    occurred_at: activity ? activity.occurred_at.slice(0, 16) : isoMinute(),
    follow_up_date: activity?.follow_up_date ?? "",
    follow_up_done: activity?.follow_up_done ?? false,
  };
}

/** An edited activity keeps its links; a new one takes the record it was logged on. */
function linksFor(activity: Activity | null | undefined, link: Link) {
  if (activity) return { contact_id: activity.contact_id, deal_id: activity.deal_id };
  return { contact_id: link?.contact_id ?? null, deal_id: link?.deal_id ?? null };
}

function toActivityInput(values: Values, activity: Activity | null | undefined, link: Link): ActivityInput {
  return {
    type: values.type,
    description: values.description,
    occurred_at: values.occurred_at.length === 16 ? `${values.occurred_at}:00` : values.occurred_at,
    ...linksFor(activity, link),
    follow_up_date: values.follow_up_date || null,
    follow_up_done: values.follow_up_date ? values.follow_up_done : false,
  };
}

function ActivityForm({ activity, link, onClose }: Omit<Props, "open">) {
  const save = useSaveActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState, control } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(activity),
  });
  const errorFor = (name: keyof Values) => formState.errors[name]?.message;
  const followUp = useWatch({ control, name: "follow_up_date" });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    save.mutate(
      { id: activity?.id, input: toActivityInput(values, activity, link) },
      {
        onSuccess: () => onClose(),
        onError: (e) => setFormError(applyServerError(e.message, Object.keys(schema.shape), setError)),
      },
    );
  });

  return (
    <PanelForm
      onSubmit={onSubmit}
      onCancel={onClose}
      saving={save.isPending}
      saveLabel={activity ? "Save" : "Log activity"}
      error={formError}
    >
      {link && !activity ? (
        <p className="muted" style={{ margin: 0 }}>
          For {link.label}
        </p>
      ) : null}
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field-label" style={{ marginBottom: 6 }}>
          Type
        </legend>
        <div className="type-choice">
          {ACTIVITY_TYPES.map((t) => {
            const Icon = ICONS[t];
            return (
              <label key={t}>
                <input type="radio" value={t} {...register("type")} />
                <Icon aria-hidden="true" />
                {ACTIVITY_LABELS[t]}
              </label>
            );
          })}
        </div>
      </fieldset>
      <Field label="Description" error={errorFor("description")}>
        <textarea rows={5} placeholder="What happened, and what's next" {...register("description")} />
      </Field>
      <Field label="When it happened" error={errorFor("occurred_at")}>
        <input type="datetime-local" {...register("occurred_at")} />
      </Field>
      <Field
        label="Follow-up date"
        optional
        error={errorFor("follow_up_date")}
        hint="Shows on the dashboard until it's marked done."
      >
        <input type="date" {...register("follow_up_date")} />
      </Field>
      {followUp ? (
        <label className="check">
          <input type="checkbox" {...register("follow_up_done")} />
          Follow-up done
        </label>
      ) : null}
    </PanelForm>
  );
}
