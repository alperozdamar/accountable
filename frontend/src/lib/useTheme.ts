import { useCallback, useState } from "react";
import { applyChoice, readStoredChoice, type ThemeChoice } from "./theme";

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>(readStoredChoice);
  const choose = useCallback((next: ThemeChoice) => {
    applyChoice(next);
    setChoice(next);
  }, []);
  return [choice, choose];
}
