import { z } from "zod";

// The backend checks these too and has the last word. Checking here as well
// means ordinary mistakes never reach the network, or the browser's console.

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:(?!\d)/i;

export const EMAIL_MESSAGE = "Enter a valid email address";
export const WEBSITE_MESSAGE = "Enter a website address, such as https://example.com";

/** The largest id the backend accepts, which is where Postgres's integer columns stop. */
const MAX_ID = 2 ** 31 - 1;

/** The id in a record's address, or null if it can't be one. */
export function recordId(text: string | undefined): number | null {
  const id = Number(text);
  return text && /^[1-9]\d*$/.test(text) && id <= MAX_ID ? id : null;
}

export function isEmail(value: string): boolean {
  return EMAIL.test(value);
}

export function isWebsite(value: string): boolean {
  if (/\s/.test(value)) return false;
  const address = HAS_SCHEME.test(value) ? value : `https://${value}`;
  // new URL would repair "http:example.com", which the backend refuses.
  if (!/^https?:\/\/[^/]/i.test(address)) return false;
  try {
    return new URL(address).hostname !== "";
  } catch {
    return false;
  }
}

/** A picker's value: required, unless a delete left the link blank. */
export function link(blankAllowed: boolean, message: string) {
  return z
    .number()
    .nullable()
    .refine((id) => id !== null || blankAllowed, message);
}

/** The most characters in a one-line box, such as a name, and in notes and descriptions. */
const MAX_LINE = 200;
const MAX_NOTES = 10_000;

/** The rule for text up to a limit. what is its name in the message, such as "job title". */
export function text(what: string, limit: number) {
  // Spread into characters, because length counts an emoji as two and the backend counts it as one.
  return z
    .string()
    .trim()
    .refine(
      (value) => [...value].length <= limit,
      `Keep the ${what} to ${limit.toLocaleString("en-US")} characters or fewer`,
    );
}

/** The rule for a one-line box, such as "job title". */
export function line(what: string) {
  return text(what, MAX_LINE);
}

/** The rule for a box that takes several lines, such as "notes". */
export function notes(what: string) {
  return text(what, MAX_NOTES);
}
