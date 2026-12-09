// Stages, their order, colors and usual probabilities: the same as backend/rules.py.
export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const CLOSED_STAGES: Stage[] = ["won", "lost"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const USUAL_PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

/** CSS variables for a stage: fill, text on fill, pale fill and darkened text. */
export function stageColors(stage: Stage) {
  return {
    fill: `var(--stage-${stage})`,
    on: `var(--stage-${stage}-on)`,
    soft: `var(--stage-${stage}-soft)`,
    ink: `var(--stage-${stage}-ink)`,
  };
}

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export const CONTACT_STATUSES = ["lead", "qualified", "customer"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];
export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export const INDUSTRIES = [
  "Software",
  "Financial services",
  "Healthcare",
  "Manufacturing",
  "Retail",
  "Logistics",
  "Education",
  "Professional services",
  "Energy",
  "Media",
  "Hospitality",
  "Public sector",
] as const;

export const ACTIVITY_TYPES = ["note", "call", "email"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
export const ACTIVITY_LABELS: Record<ActivityType | "stage_change", string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};
