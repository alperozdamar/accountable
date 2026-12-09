// Money and date formats (concern 10). Dates from the API are plain dates ("2026-12-09")
// or local times without a zone ("2026-12-09T10:42:00"), and are read as local.
import { differenceInCalendarDays, format, isValid, parseISO } from "date-fns";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** $48,500 */
export function money(value: number): string {
  return dollars.format(Math.round(value));
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** Short money for charts and tiles: $1.2M, $120k, $48.5k, $950. */
export function moneyShort(value: number): string {
  const sign = value < 0 ? "-" : "";
  const n = Math.abs(value);
  if (n >= 1_000_000) return `${sign}$${trim(n / 1_000_000, 2)}M`;
  if (n >= 100_000) return `${sign}$${Math.round(n / 1_000)}k`;
  if (n >= 1_000) return `${sign}$${trim(n / 1_000, 1)}k`;
  return `${sign}$${Math.round(n)}`;
}

/** 0.65 -> "65%" */
export function percent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

export function parseDay(value: string): Date {
  return parseISO(value);
}

/** "Dec 9, 2026" */
export function dateMedium(value: string): string {
  const d = parseISO(value);
  return isValid(d) ? format(d, "MMM d, yyyy") : "";
}

/** "Dec 9", with the year only when the date is more than about ten months away. */
export function dateShort(value: string, today: Date = new Date()): string {
  const d = parseISO(value);
  if (!isValid(d)) return "";
  return Math.abs(differenceInCalendarDays(d, today)) <= 300 ? format(d, "MMM d") : format(d, "MMM d, yyyy");
}

/** "Wednesday 9 December 2026" */
export function dateLong(d: Date): string {
  return format(d, "EEEE d MMMM yyyy");
}

/** When something happened, in plain words: "Today, 10:42", "Yesterday, 14:20", "Dec 3, 11:05". */
export function when(value: string, now: Date = new Date()): string {
  const d = parseISO(value);
  if (!isValid(d)) return "";
  const time = format(d, "HH:mm");
  const days = differenceInCalendarDays(now, d);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  if (d.getFullYear() === now.getFullYear()) return `${format(d, "MMM d")}, ${time}`;
  return `${format(d, "MMM d, yyyy")}, ${time}`;
}

/** "2026-12" -> "Dec" (or "Dec 2026" with the year). */
export function monthLabel(month: string, withYear = false): string {
  const d = parseISO(`${month}-01`);
  return format(d, withYear ? "MMMM yyyy" : "MMM");
}

/** Today's date as "2026-12-09", in local time. */
export function isoDay(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd");
}

/** A local time as "2026-12-09T10:42", for datetime-local inputs. */
export function isoMinute(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function plural(n: number, word: string, many = `${word}s`): string {
  return `${n} ${n === 1 ? word : many}`;
}
