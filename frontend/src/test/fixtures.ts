// A small, consistent data set for unit tests, shaped like the API's answers, plus factories
// for one-off records. sampleRoutes() answers every read the screens make.
import type {
  Activity,
  Board,
  Card,
  Column,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Organization,
  OrganizationDetail,
} from "../api/types";
import { STAGES, STAGE_LABELS, USUAL_PROBABILITY, isOpen, type Stage } from "../lib/stages";
import type { Routes } from "./api";

const STAMP = "2026-01-01T09:00:00";

export function organization(fields: Partial<Organization> & Pick<Organization, "id" | "name">): Organization {
  return {
    website: "",
    industry: "Software",
    notes: "",
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    created_at: STAMP,
    updated_at: STAMP,
    created_by_email: null,
    ...fields,
  };
}

export function contact(
  fields: Partial<Contact> & Pick<Contact, "id" | "first_name" | "last_name" | "organization_id">,
): Contact {
  return {
    email: "",
    phone: "",
    job_title: "",
    organization_name: "",
    status: "lead",
    created_at: STAMP,
    updated_at: STAMP,
    created_by_email: null,
    ...fields,
  };
}

export function deal(fields: Partial<Deal> & Pick<Deal, "id" | "name">): Deal {
  const stage = fields.stage ?? "new";
  const value = fields.value ?? 10_000;
  const probability = fields.probability ?? USUAL_PROBABILITY[stage];
  return {
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    expected_revenue: Math.round((value * probability) / 100),
    close_date: "2027-03-01",
    late: false,
    position: fields.id * 1000,
    created_at: STAMP,
    updated_at: STAMP,
    created_by_email: null,
    ...fields,
  };
}

export function activity(fields: Partial<Activity> & Pick<Activity, "id" | "description">): Activity {
  return {
    type: "note",
    occurred_at: "2026-12-10T10:30:00",
    contact_id: null,
    contact_name: null,
    deal_id: null,
    deal_name: null,
    deal_deleted: false,
    organization_id: null,
    organization_name: null,
    from_stage: null,
    to_stage: null,
    follow_up_date: null,
    follow_up_done: false,
    created_at: STAMP,
    created_by_email: null,
    ...fields,
  };
}

// --- The sample data set ------------------------------------------------------------------

export const organizations: Organization[] = [
  organization({
    id: 1,
    name: "Acme Analytics",
    website: "https://acme.example",
    industry: "Software",
    contact_count: 2,
    open_deal_count: 1,
    open_value: 48_500,
  }),
  organization({
    id: 2,
    name: "Northwind Health",
    website: "https://northwind.example",
    industry: "Healthcare",
    contact_count: 1,
    open_deal_count: 1,
    open_value: 120_000,
  }),
];

export const contacts: Contact[] = [
  contact({
    id: 1,
    first_name: "Rachel",
    last_name: "Kim",
    email: "rachel@acme.example",
    phone: "+1 555 0101",
    job_title: "VP Operations",
    organization_id: 1,
    organization_name: "Acme Analytics",
    status: "customer",
  }),
  contact({
    id: 2,
    first_name: "Omar",
    last_name: "Haddad",
    job_title: "IT Director",
    organization_id: 1,
    organization_name: "Acme Analytics",
    status: "lead",
  }),
  contact({
    id: 3,
    first_name: "Grace",
    last_name: "Liu",
    job_title: "CFO",
    organization_id: 2,
    organization_name: "Northwind Health",
    status: "qualified",
  }),
];

export const deals: Deal[] = [
  deal({
    id: 1,
    name: "Data platform migration",
    organization_id: 1,
    organization_name: "Acme Analytics",
    contact_id: 1,
    contact_name: "Rachel Kim",
    stage: "proposal",
    value: 48_500,
  }),
  deal({
    id: 2,
    name: "Quality dashboards",
    organization_id: 2,
    organization_name: "Northwind Health",
    contact_id: 3,
    contact_name: "Grace Liu",
    stage: "negotiation",
    value: 120_000,
    close_date: "2026-11-20",
    late: true,
  }),
  deal({
    id: 3,
    name: "200-seat Analytics renewal",
    organization_id: 1,
    organization_name: "Acme Analytics",
    stage: "won",
    value: 30_000,
    close_date: "2026-12-01",
  }),
];

export const activities: Activity[] = [
  activity({
    id: 1,
    type: "call",
    description: "Walked through the proposal",
    contact_id: 1,
    contact_name: "Rachel Kim",
    deal_id: 1,
    deal_name: "Data platform migration",
    organization_id: 1,
    organization_name: "Acme Analytics",
    follow_up_date: "2026-12-01",
  }),
  activity({
    id: 2,
    type: "email",
    description: "Sent pricing",
    occurred_at: "2026-12-12T14:20:00",
    contact_id: 3,
    contact_name: "Grace Liu",
    deal_id: 2,
    deal_name: "Quality dashboards",
    organization_id: 2,
    organization_name: "Northwind Health",
    follow_up_date: "2027-01-05",
  }),
  activity({
    id: 3,
    type: "stage_change",
    description: "Moved from Proposal to Negotiation",
    occurred_at: "2026-12-14T11:15:00",
    deal_id: 2,
    deal_name: "Quality dashboards",
    organization_id: 2,
    organization_name: "Northwind Health",
    from_stage: "proposal",
    to_stage: "negotiation",
  }),
];

function card(d: Deal): Card {
  const { id, name, organization_id, organization_name, contact_id, contact_name, stage } = d;
  const { value, probability, expected_revenue, close_date, late, position } = d;
  return {
    id,
    name,
    organization_id,
    organization_name,
    contact_id,
    contact_name,
    stage,
    value,
    probability,
    expected_revenue,
    close_date,
    late,
    position,
  };
}

/** The board for a set of deals, with totals worked out the way the API does. */
export function boardFor(list: Deal[], olderCount: Partial<Record<Stage, number>> = {}): Board {
  const columns: Column[] = STAGES.map((stage) => {
    const inStage = list.filter((d) => d.stage === stage).sort((a, b) => a.position - b.position);
    return {
      stage,
      label: STAGE_LABELS[stage],
      usual_probability: USUAL_PROBABILITY[stage],
      count: inStage.length,
      total_value: inStage.reduce((sum, d) => sum + d.value, 0),
      expected_revenue: inStage.reduce((sum, d) => sum + d.expected_revenue, 0),
      older_count: olderCount[stage] ?? 0,
      deals: inStage.map(card),
    };
  });
  const open = list.filter((d) => isOpen(d.stage));
  return {
    columns,
    totals: {
      open_count: open.length,
      open_value: open.reduce((sum, d) => sum + d.value, 0),
      expected_revenue: open.reduce((sum, d) => sum + d.expected_revenue, 0),
      late_count: open.filter((d) => d.late).length,
    },
    closed_window_days: 90,
  };
}

export const dashboard: Dashboard = {
  today: "2026-12-17",
  tiles: {
    open_pipeline: { value: 168_500, count: 2 },
    expected_revenue: 114_250,
    won_this_month: { value: 30_000, count: 1 },
    win_rate: { rate: 0.6, won: 3, lost: 2 },
  },
  monthly: Array.from({ length: 12 }, (_, i) => {
    const month = `${i === 0 ? 2025 : 2026}-${String(i === 0 ? 12 : i).padStart(2, "0")}`;
    return { month, won_value: i * 10_000, won_count: i % 3 };
  }),
  funnel: [
    { stage: "new", label: "New", count: 3, value: 198_500 },
    { stage: "qualified", label: "Qualified", count: 3, value: 198_500 },
    { stage: "proposal", label: "Proposal", count: 3, value: 198_500 },
    { stage: "negotiation", label: "Negotiation", count: 2, value: 150_000 },
    { stage: "won", label: "Won", count: 1, value: 30_000 },
  ],
  open_by_stage: [
    { stage: "new", label: "New", usual_probability: 10, count: 0, value: 0, expected_revenue: 0 },
    { stage: "qualified", label: "Qualified", usual_probability: 25, count: 0, value: 0, expected_revenue: 0 },
    { stage: "proposal", label: "Proposal", usual_probability: 50, count: 1, value: 48_500, expected_revenue: 24_250 },
    {
      stage: "negotiation",
      label: "Negotiation",
      usual_probability: 75,
      count: 1,
      value: 120_000,
      expected_revenue: 90_000,
    },
  ],
  recent_activity: [...activities].reverse(),
  follow_ups: { overdue: [activities[0]], upcoming: [activities[1]] },
};

export function organizationDetail(id: number): OrganizationDetail {
  const org = organizations.find((o) => o.id === id)!;
  return {
    ...org,
    contacts: contacts.filter((c) => c.organization_id === id),
    deals: deals.filter((d) => d.organization_id === id),
  };
}

export function contactDetail(id: number): ContactDetail {
  const person = contacts.find((c) => c.id === id)!;
  return {
    ...person,
    deals: deals.filter((d) => d.contact_id === id),
    timeline: activities.filter((a) => a.contact_id === id),
  };
}

export function dealDetail(id: number): DealDetail {
  const found = deals.find((d) => d.id === id)!;
  return { ...found, timeline: activities.filter((a) => a.deal_id === id).reverse() };
}

/** Every read the screens make, answered from the sample data set. */
export function sampleRoutes(): Routes {
  return {
    "GET /organizations": organizations,
    "GET /organizations/:id": (_: unknown, p: Record<string, string>) => organizationDetail(Number(p.id)),
    "GET /contacts": contacts,
    "GET /contacts/:id": (_: unknown, p: Record<string, string>) => contactDetail(Number(p.id)),
    "GET /deals": deals,
    "GET /deals/:id": (_: unknown, p: Record<string, string>) => dealDetail(Number(p.id)),
    "GET /pipeline": boardFor(deals, { won: 10 }),
    "GET /dashboard": dashboard,
    "GET /activities": activities,
  };
}
