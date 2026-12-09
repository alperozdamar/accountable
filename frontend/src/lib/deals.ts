import { isOpen, type Stage } from "./stages";

/** Late: an open deal whose expected close date is before today. */
export function isLate(stage: Stage, closeDate: string, today: string): boolean {
  return isOpen(stage) && closeDate < today;
}

/** A deal's value times its probability of close. */
export function expectedRevenue(value: number, probability: number): number {
  return (value * probability) / 100;
}
