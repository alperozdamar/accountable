import { useRef } from "react";

/**
 * Remember what had focus when a dialog opened, and put focus back there when it closes.
 * Radix does this itself, but loses track under React StrictMode's double mount.
 */
export function useReturnFocus(open: boolean) {
  const opener = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (open && !wasOpen.current && typeof document !== "undefined") {
    opener.current = document.activeElement as HTMLElement | null;
  }
  wasOpen.current = open;
  return (event: Event) => {
    const el = opener.current;
    if (el && el.isConnected && el !== document.body) {
      event.preventDefault();
      el.focus();
    }
  };
}
