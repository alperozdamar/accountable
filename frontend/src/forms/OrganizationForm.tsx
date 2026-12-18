import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useSaveOrganization } from "../api/hooks";
import type { Organization } from "../api/types";
import { PanelForm, SidePanel } from "../components/SidePanel";
import { INDUSTRIES } from "../lib/stages";
import { Field } from "./Field";
import { applyServerError } from "./serverErrors";

const schema = z.object({
  name: z.string().trim().min(1, "Enter the organization's name").max(200, "Keep the name under 200 characters"),
  website: z.string().trim().max(2000, "Keep the website under 2,000 characters"),
  industry: z.string(),
  notes: z.string().max(10000, "Keep notes under 10,000 characters"),
});
type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  organization?: Organization | null;
  onClose: () => void;
  onSaved?: (org: Organization) => void;
}

export function OrganizationFormPanel({ open, organization, onClose, onSaved }: Props) {
  return (
    <SidePanel open={open} title={organization ? "Edit organization" : "Add organization"} onClose={onClose}>
      <OrganizationForm organization={organization} onClose={onClose} onSaved={onSaved} />
    </SidePanel>
  );
}

function OrganizationForm({ organization, onClose, onSaved }: Omit<Props, "open">) {
  const save = useSaveOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const errors = formState.errors;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    save.mutate(
      { id: organization?.id, input: values },
      {
        onSuccess: (org) => {
          onSaved?.(org);
          onClose();
        },
        onError: (e) =>
          setFormError(
            applyServerError(e.message, Object.keys(schema.shape), setError, (m) =>
              m.includes("already exists") ? "name" : null,
            ),
          ),
      },
    );
  });

  return (
    <PanelForm
      onSubmit={onSubmit}
      onCancel={onClose}
      saving={save.isPending}
      saveLabel={organization ? "Save" : "Add organization"}
      error={formError}
    >
      <Field label="Name" error={errors.name?.message}>
        <input type="text" autoComplete="organization" {...register("name")} />
      </Field>
      <Field label="Website" optional error={errors.website?.message}>
        <input type="text" inputMode="url" placeholder="https://" {...register("website")} />
      </Field>
      <Field label="Industry" optional error={errors.industry?.message}>
        <select {...register("industry")}>
          <option value="">Not set</option>
          {INDUSTRIES.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Notes" optional error={errors.notes?.message}>
        <textarea rows={6} {...register("notes")} />
      </Field>
    </PanelForm>
  );
}
