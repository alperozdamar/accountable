import { Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/useTheme";

export function ThemeToggle() {
  const [theme, toggleTheme] = useTheme();
  const target = theme === "dark" ? "Light mode" : "Dark mode";
  const Icon = theme === "dark" ? Sun : Moon;
  return (
    <button type="button" className="theme-toggle" onClick={toggleTheme} title={`Switch to ${target.toLowerCase()}`}>
      <Icon aria-hidden="true" strokeWidth={1.8} />
      {target}
    </button>
  );
}
