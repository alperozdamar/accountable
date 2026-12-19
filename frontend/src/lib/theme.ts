// Light or dark mode. The attribute on <html> is the source of truth; the stored choice only
// survives reloads. index.html sets the attribute before the app loads, using the same key.
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";

/** Anything other than "dark", including nothing or blocked storage, is light (decision 11). */
export function readStoredTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The mode still applies for this visit when storage is blocked.
  }
}
