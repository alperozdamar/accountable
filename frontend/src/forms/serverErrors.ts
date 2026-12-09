import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { fieldError } from "../api/client";

/**
 * Show an error from the API beside its field when it names one ("name: ..."), or return it
 * to show at the top of the form.
 */
export function applyServerError<T extends FieldValues>(
  message: string,
  fields: readonly string[],
  setError: UseFormSetError<T>,
  guess?: (message: string) => string | null,
): string | null {
  const parsed = fieldError(message);
  if (parsed && fields.includes(parsed.field)) {
    setError(parsed.field as Path<T>, { type: "server", message: parsed.message });
    return null;
  }
  const field = guess?.(message);
  if (field && fields.includes(field)) {
    setError(field as Path<T>, { type: "server", message });
    return null;
  }
  return message;
}
