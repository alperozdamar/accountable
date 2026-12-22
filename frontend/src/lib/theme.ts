// The theme choice: Light, Dark or System (decision 11). The attribute on <html> is what the
// styles read, and always says "light" or "dark". index.html sets it before the app loads,
// using the same key and the same rule for System.
export type ThemeChoice = "light" | "dark" | "system";
export type Theme = "light" | "dark";

export const THEME_KEY = "accountable-theme";
export const THEME_CHOICES: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

const DEVICE_DARK_QUERY = "(prefers-color-scheme: dark)";

/** Anything other than "dark" or "system", including nothing or blocked storage, is light. */
export function readStoredChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "dark" || stored === "system" ? stored : "light";
  } catch {
    return "light";
  }
}

function deviceIsDark(): boolean {
  return window.matchMedia(DEVICE_DARK_QUERY).matches;
}

export function resolveTheme(choice: ThemeChoice): Theme {
  if (choice === "system") return deviceIsDark() ? "dark" : "light";
  return choice;
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Show the choice now, and keep it for the next visit. */
export function applyChoice(choice: ThemeChoice): void {
  document.documentElement.dataset.theme = resolveTheme(choice);
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    // The mode still applies for this visit when storage is blocked.
  }
}

/** Keep System in step with the device while the app is open. Returns a function that stops it. */
export function followDeviceTheme(): () => void {
  const query = window.matchMedia(DEVICE_DARK_QUERY);
  const onChange = () => {
    if (readStoredChoice() === "system") document.documentElement.dataset.theme = resolveTheme("system");
  };
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
