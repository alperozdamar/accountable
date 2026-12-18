import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useContacts, useOrganizations, useSaveDeal } from "../api/hooks";
import type { Contact, Deal, DealInput, Organization } from "../api/types";
import { PanelForm, SidePanel } from "../components/SidePanel";
import { STAGES, STAGE_LABELS, USUAL_PROBABILITY, type Stage } from "../lib/stages";
import { Field } from "./Field";
import { applyServerError } from "./serverErrors";

const MAX_VALUE = 1_000_000_000;

const schema = z.object({
  name: z.string().trim().min(1, "Enter a name for the deal").max(200, "Keep the name under 200 characters"),
  organization_id: z.string(),
  contact_id: z.string(),
  stage: z.enum(STAGES),
  value: z
    .string()
    .trim()
    .min(1, "Enter the deal's value")
    .refine((v) => /^\d+$/.test(v.replace(/[$,]/g, "")), "Enter a value in whole dollars, zero or more")
    .refine((v) => Number(v.replace(/[$,]/g, "")) <= MAX_VALUE, "Values go up to $1,000,000,000"),
  probability: z
    .string()
    .trim()
    .min(1, "Enter a probability from 0 to 100")
    .refine((v) => /^\d+$/.test(v) && Number(v) <= 100, "Enter a probability from 0 to 100"),
  close_date: z.string().min(1, "Choose the expected close date"),
});
type Values = z.infer<typeof schema>;

export interface DealDefaults {
  stage?: Stage;
  organization_id?: number | null;
  contact_id?: number | null;
}

interface FormProps {
  deal?: Deal | null;
  defaults?: DealDefaults;
  organizations: Organization[];
  contacts: Contact[];
  onSave: (input: DealInput) => Promise<unknown>;
  onCancel: () => void;
}

function initialValues(deal: Deal | null | undefined, defaults: DealDefaults | undefined): Values {
  if (deal) {
    return {
      name: deal.name,
      organization_id: String(deal.organization_id ?? ""),
      contact_id: String(deal.contact_id ?? ""),
      stage: deal.stage,
      value: String(deal.value),
      probability: String(deal.probability),
      close_date: deal.close_date,
    };
  }
  const stage: Stage = defaults?.stage ?? "new";
  return {
    name: "",
    organization_id: String(defaults?.organization_id ?? ""),
    contact_id: String(defaults?.contact_id ?? ""),
    stage,
    value: "",
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: "",
  };
}

function toDealInput(values: Values): DealInput {
  return {
    name: values.name,
    organization_id: values.organization_id ? Number(values.organization_id) : null,
    contact_id: values.contact_id ? Number(values.contact_id) : null,
    stage: values.stage,
    value: Number(values.value.replace(/[$,]/g, "")),
    probability: Number(values.probability),
    close_date: values.close_date,
  };
}

export function DealForm({ deal, defaults, organizations, contacts, onSave, onCancel }: FormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { register, handleSubmit, setError, formState, control, setValue, getValues } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(deal, defaults),
  });
  const errorFor = (name: keyof Values) => formState.errors[name]?.message;
  const orgId = useWatch({ control, name: "organization_id" });

  // Only contacts at the chosen organization are offered (R20).
  const offered = orgId ? contacts.filter((c) => String(c.organization_id) === orgId) : contacts;

  useEffect(() => {
    const current = getValues("contact_id");
    if (current && orgId && !contacts.some((c) => String(c.id) === current && String(c.organization_id) === orgId)) {
      setValue("contact_id", "");
    }
  }, [orgId, contacts, getValues, setValue]);

  const stageField = register("stage", {
    onChange: (e) => setValue("probability", String(USUAL_PROBABILITY[e.target.value as Stage])),
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setSaving(true);
    try {
      await onSave(toDealInput(values));
    } catch (e) {
      setFormError(applyServerError((e as Error).message, Object.keys(schema.shape), setError));
    } finally {
      setSaving(false);
    }
  });

  return (
    <PanelForm
      onSubmit={onSubmit}
      onCancel={onCancel}
      saving={saving}
      saveLabel={deal ? "Save" : "Add deal"}
      error={formError}
    >
      <Field label="Name" error={errorFor("name")}>
        <input type="text" placeholder="What they’re buying, such as 40 seats" {...register("name")} />
      </Field>
      <Field label="Organization" optional error={errorFor("organization_id")}>
        <select {...register("organization_id")}>
          <option value="">No organization</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Main contact" optional error={errorFor("contact_id")}>
        <select {...register("contact_id")}>
          <option value="">No main contact</option>
          {offered.map((c) => (
            <option key={c.id} value={c.id}>
              {c.first_name} {c.last_name}
              {orgId ? "" : `, ${c.organization_name}`}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Stage" error={errorFor("stage")}>
        <select {...stageField}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {STAGE_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
      <div className="field-row">
        <Field label="Value in US dollars" error={errorFor("value")}>
          <input type="text" inputMode="numeric" placeholder="48500" {...register("value")} />
        </Field>
        <Field label="Probability of close (%)" error={errorFor("probability")}>
          <input type="number" min={0} max={100} step={1} {...register("probability")} />
        </Field>
      </div>
      <Field
        label="Expected close date"
        error={errorFor("close_date")}
        hint="Moving a deal to Won or Lost sets this to the day it closed."
      >
        <input type="date" {...register("close_date")} />
      </Field>
    </PanelForm>
  );
}

interface PanelProps {
  open: boolean;
  deal?: Deal | null;
  defaults?: DealDefaults;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
}

export function DealFormPanel({ open, deal, defaults, onClose, onSaved }: PanelProps) {
  return (
    <SidePanel open={open} title={deal ? "Edit deal" : "Add deal"} onClose={onClose}>
      <DealFormLoader deal={deal} defaults={defaults} onClose={onClose} onSaved={onSaved} />
    </SidePanel>
  );
}

function DealFormLoader({ deal, defaults, onClose, onSaved }: Omit<PanelProps, "open">) {
  const organizations = useOrganizations();
  const contacts = useContacts();
  const save = useSaveDeal();
  if (!organizations.data || !contacts.data) return <div className="body loading">Loading</div>;
  return (
    <DealForm
      deal={deal}
      defaults={defaults}
      organizations={organizations.data}
      contacts={contacts.data}
      onCancel={onClose}
      onSave={async (input) => {
        const saved = await save.mutateAsync({ id: deal?.id, input });
        onSaved?.(saved);
        onClose();
      }}
    />
  );
}
