/** "ann.able@x.com" -> "AA", "sam@x.com" -> "SA": the first letters of the name's parts. */
export function initials(email: string): string {
  const name = email.split("@")[0];
  const parts = name.split(/[._-]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : (parts[0] ?? "").slice(0, 2);
  return letters.toUpperCase();
}
