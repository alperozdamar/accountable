import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useOrganizations, useSaveContact } from "../api/hooks";
import type { Contact, Organization } from "../api/types";
import { PanelForm, SidePanel } from "../components/SidePanel";
import { CONTACT_STATUSES, STATUS_LABELS } from "../lib/stages";
import { Field } from "./Field";
import { applyServerError } from "./serverErrors";

const schema = z.object({
  first_name: z.string().trim().min(1, "Enter a first name").max(200, "Keep it under 200 characters"),
  last_name: z.string().trim().min(1, "Enter a last name").max(200, "Keep it under 200 characters"),
  email: z
    .string()
    .trim()
    .max(254, "Keep the email under 254 characters")
    .refine((v) => v === "" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Enter a valid email address"),
  phone: z.string().trim().max(50, "Keep the phone number under 50 characters"),
  job_title: z.string().trim().max(200, "Keep the job title under 200 characters"),
  organization_id: z.string().min(1, "Choose an organization"),
  status: z.enum(CONTACT_STATUSES),
});
type Values = z.infer<typeof schema>;

interface Props {
  open: boolean;
  contact?: Contact | null;
  organizationId?: number;
  onClose: () => void;
  onSaved?: (contact: Contact) => void;
}

export function ContactFormPanel({ open, contact, organizationId, onClose, onSaved }: Props) {
  return (
    <SidePanel open={open} title={contact ? "Edit contact" : "Add contact"} onClose={onClose}>
      <ContactFormLoader contact={contact} organizationId={organizationId} onClose={onClose} onSaved={onSaved} />
    </SidePanel>
  );
}

// The organization list must be there before the form is drawn: a <select> only shows its
// starting value if that option already exists when the form registers it.
function ContactFormLoader(props: Omit<Props, "open">) {
  const organizations = useOrganizations();
  if (!organizations.data) return <div className="body loading">Loading</div>;
  return <ContactForm {...props} organizations={organizations.data} />;
}

function initialValues(contact: Contact | null | undefined, organizationId: number | undefined): Values {
  if (!contact) {
    const blank = { first_name: "", last_name: "", email: "", phone: "", job_title: "" };
    return { ...blank, organization_id: String(organizationId ?? ""), status: "lead" };
  }
  const { first_name, last_name, email, phone, job_title, status } = contact;
  return { first_name, last_name, email, phone, job_title, organization_id: String(contact.organization_id), status };
}

function ContactForm({
  contact,
  organizationId,
  organizations,
  onClose,
  onSaved,
}: Omit<Props, "open"> & { organizations: Organization[] }) {
  const save = useSaveContact();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(contact, organizationId),
  });
  const errorFor = (name: keyof Values) => formState.errors[name]?.message;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    save.mutate(
      { id: contact?.id, input: { ...values, organization_id: Number(values.organization_id) } },
      {
        onSuccess: (saved) => {
          onSaved?.(saved);
          onClose();
        },
        onError: (e) => setFormError(applyServerError(e.message, Object.keys(schema.shape), setError)),
      },
    );
  });

  return (
    <PanelForm
      onSubmit={onSubmit}
      onCancel={onClose}
      saving={save.isPending}
      saveLabel={contact ? "Save" : "Add contact"}
      error={formError}
    >
      <div className="field-row">
        <Field label="First name" error={errorFor("first_name")}>
          <input type="text" autoComplete="given-name" {...register("first_name")} />
        </Field>
        <Field label="Last name" error={errorFor("last_name")}>
          <input type="text" autoComplete="family-name" {...register("last_name")} />
        </Field>
      </div>
      <Field label="Organization" error={errorFor("organization_id")}>
        <select {...register("organization_id")}>
          <option value="">Choose an organization</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Job title" optional error={errorFor("job_title")}>
        <input type="text" autoComplete="organization-title" {...register("job_title")} />
      </Field>
      <Field label="Email" optional error={errorFor("email")}>
        <input type="email" autoComplete="email" {...register("email")} />
      </Field>
      <Field label="Phone" optional error={errorFor("phone")}>
        <input type="tel" autoComplete="tel" {...register("phone")} />
      </Field>
      <Field label="Status" error={errorFor("status")}>
        <select {...register("status")}>
          {CONTACT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </Field>
    </PanelForm>
  );
}
