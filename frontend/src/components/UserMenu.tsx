// The initials button in the top bar and the menu it opens: who is signed in, the theme, and
// sign-out (R57, R67, R68). The menu follows the ARIA menu pattern, with arrow keys between items.
import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { initials } from "../auth/initials";
import { useAuth } from "../auth/AuthProvider";
import { THEME_CHOICES } from "../lib/theme";
import { useTheme } from "../lib/useTheme";

const ITEM_SELECTOR = '[role="menuitem"], [role="menuitemradio"]';

/** Close when a press lands outside the menu. */
function useDismissOutside(open: boolean, close: () => void, container: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onPress = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onPress);
    return () => document.removeEventListener("mousedown", onPress);
  }, [open, close, container]);
}

export function UserMenu() {
  const { email, signOut } = useAuth();
  const [theme, chooseTheme] = useTheme();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useDismissOutside(open, () => setOpen(false), root);

  // Focus moves into the menu as it opens, so the keyboard can carry on from there.
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>(ITEM_SELECTOR)?.focus();
  }, [open]);

  function closeToButton() {
    setOpen(false);
    button.current?.focus();
  }

  function moveFocus(step: number | "first" | "last") {
    const items = Array.from(menu.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []);
    const here = items.indexOf(document.activeElement as HTMLElement);
    const target =
      step === "first" ? 0 : step === "last" ? items.length - 1 : (here + step + items.length) % items.length;
    items[target]?.focus();
  }

  const keyMoves: Record<string, number | "first" | "last"> = { ArrowDown: 1, ArrowUp: -1, Home: "first", End: "last" };

  function onKeyDown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeToButton();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key in keyMoves) {
      event.preventDefault();
      moveFocus(keyMoves[event.key]);
    }
  }

  async function leave() {
    setOpen(false);
    await signOut();
  }

  return (
    <div className="user-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="user-button"
        aria-label="User menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        onClick={() => setOpen(!open)}
      >
        <span aria-hidden="true">{initials(email ?? "")}</span>
      </button>
      {open ? (
        <div className="user-menu-panel">
          <p className="user-menu-email">{email}</p>
          <div id={`${id}-menu`} role="menu" aria-label="User menu" tabIndex={-1} ref={menu} onKeyDown={onKeyDown}>
            <div role="group" aria-label="Theme">
              {THEME_CHOICES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === value}
                  className="user-menu-item"
                  tabIndex={-1}
                  onClick={() => chooseTheme(value)}
                >
                  {label}
                  {theme === value ? <Check aria-hidden="true" size={16} /> : null}
                </button>
              ))}
            </div>
            <div role="separator" className="user-menu-rule" />
            <button type="button" role="menuitem" className="user-menu-item" tabIndex={-1} onClick={() => void leave()}>
              Sign out
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
