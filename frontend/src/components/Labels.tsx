import { STAGE_LABELS, STATUS_LABELS, stageColors, type ContactStatus, type Stage } from "../lib/stages";

export function StageLabel({ stage }: { stage: Stage }) {
  const c = stageColors(stage);
  return (
    <span className="label" style={{ background: c.soft, color: c.ink }}>
      <span className="label-dot" style={{ background: c.fill }} aria-hidden="true" />
      {STAGE_LABELS[stage]}
    </span>
  );
}

export function StatusLabel({ status }: { status: ContactStatus }) {
  return <span className={`label status-${status}`}>{STATUS_LABELS[status]}</span>;
}

export function LateLabel() {
  return <span className="late-label">Late</span>;
}
