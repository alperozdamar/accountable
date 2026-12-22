import type { ActivityType, ContactStatus, Stage } from "../lib/stages";

export interface Organization {
  id: number;
  name: string;
  website: string;
  industry: string;
  notes: string;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
  created_at: string;
  updated_at: string;
  created_by_email: string | null;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface Contact {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number;
  organization_name: string;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
  created_by_email: string | null;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: Activity[];
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string;
  late: boolean;
  position: number;
  created_at: string;
  updated_at: string;
  created_by_email: string | null;
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface Activity {
  id: number;
  type: ActivityType | "stage_change";
  description: string;
  occurred_at: string;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  deal_deleted: boolean;
  organization_id: number | null;
  organization_name: string | null;
  from_stage: Stage | null;
  to_stage: Stage | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
  created_at: string;
  created_by_email: string | null;
}

export interface DeleteImpact {
  can_delete: boolean;
  message: string | null;
  contacts?: number;
  deals?: number;
  activities?: number;
}

export type Card = Pick<
  Deal,
  | "id"
  | "name"
  | "organization_id"
  | "organization_name"
  | "contact_id"
  | "contact_name"
  | "stage"
  | "value"
  | "probability"
  | "expected_revenue"
  | "close_date"
  | "late"
  | "position"
>;

export interface Column {
  stage: Stage;
  label: string;
  usual_probability: number;
  count: number;
  total_value: number;
  expected_revenue: number;
  older_count: number;
  deals: Card[];
}

export interface Board {
  columns: Column[];
  totals: { open_count: number; open_value: number; expected_revenue: number; late_count: number };
  closed_window_days: number;
}

export interface Dashboard {
  today: string;
  tiles: {
    open_pipeline: { value: number; count: number };
    expected_revenue: number;
    won_this_month: { value: number; count: number };
    win_rate: { rate: number | null; won: number; lost: number };
  };
  monthly: { month: string; won_value: number; won_count: number }[];
  funnel: { stage: Stage; label: string; count: number; value: number }[];
  open_by_stage: {
    stage: Stage;
    label: string;
    usual_probability: number;
    count: number;
    value: number;
    expected_revenue: number;
  }[];
  recent_activity: Activity[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
}

export interface OrganizationInput {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

export interface ContactInput {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: number;
  status: ContactStatus;
}

export interface DealInput {
  name: string;
  organization_id: number | null;
  contact_id: number | null;
  stage: Stage;
  value: number;
  probability: number | null;
  close_date: string;
}

export interface ActivityInput {
  type: ActivityType;
  description: string;
  occurred_at: string | null;
  contact_id: number | null;
  deal_id: number | null;
  follow_up_date: string | null;
  follow_up_done: boolean;
}

export interface MoveInput {
  stage: Stage;
  above_id: number | null;
  below_id: number | null;
}
