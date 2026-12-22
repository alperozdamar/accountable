// The search box in the top bar: a combobox over organizations, contacts and deals (R72 to R76).
import { Search } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useNavigate } from "react-router";
import { MAX_SEARCH_LENGTH, MIN_SEARCH_LENGTH, useSearch, type SearchResults } from "../api/search";
import { STAGE_LABELS, type Stage } from "../lib/stages";

const DEBOUNCE_MS = 200;

interface Option {
  key: string;
  name: string;
  detail: string;
  to: string;
}

interface Group {
  label: string;
  options: Option[];
}

function detailOf(organization: string | null, stage?: Stage): string {
  return [organization, stage ? STAGE_LABELS[stage] : null].filter(Boolean).join(" · ");
}

function groupsOf(results: SearchResults): Group[] {
  const groups: Group[] = [
    {
      label: "Organizations",
      options: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        name: o.name,
        detail: "",
        to: `/organizations/${o.id}`,
      })),
    },
    {
      label: "Contacts",
      options: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        name: c.name,
        detail: detailOf(c.organization_name),
        to: `/contacts/${c.id}`,
      })),
    },
    {
      label: "Deals",
      options: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        name: d.name,
        detail: detailOf(d.organization_name, d.stage),
        to: `/deals/${d.id}`,
      })),
    },
  ];
  return groups.filter((g) => g.options.length > 0);
}

function typingInAField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable]") !== null;
}

/** The text, but only once it has stopped changing for a moment. */
function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

/** "/" moves focus to the box, unless the person is already typing somewhere. */
function useSlashToFocus(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || typingInAField(event.target)) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [input]);
}

export function SearchBox() {
  const id = useId();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(-1);
  const typed = useDebounced(text).trim();
  const current = typed === text.trim(); // false while the debounce or the request still holds the previous text
  const { data } = useSearch(typed);
  useSlashToFocus(input);

  const searching = typed.length >= MIN_SEARCH_LENGTH;
  const groups = searching && current && data ? groupsOf(data) : [];
  const options = groups.flatMap((g) => g.options);
  const showing = open && searching && current && data !== undefined;
  const active = options[selected] as Option | undefined;
  const optionId = (option: Option) => `${id}-${option.key}`;

  function pick(option: Option) {
    setOpen(false);
    setText("");
    navigate(option.to);
  }

  function move(step: 1 | -1) {
    setOpen(true);
    const last = options.length - 1;
    if (last < 0) return;
    if (step === 1) setSelected(selected >= last ? 0 : selected + 1);
    else setSelected(selected <= 0 ? last : selected - 1);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && showing && active) {
      event.preventDefault();
      pick(active);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="search">
      <Search aria-hidden="true" size={16} className="search-icon" />
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Search organizations, contacts and deals"
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={showing && active ? optionId(active) : undefined}
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        placeholder="Search"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSelected(-1);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
      <div role="status" className="sr-only">
        {showing ? (options.length === 0 ? "No results" : `${options.length} results`) : ""}
      </div>
      {showing ? (
        <div className="search-panel" id={`${id}-list`} role="listbox" aria-label="Search results">
          {options.length === 0 ? <p className="search-empty">No results for “{typed}”</p> : null}
          {groups.map((group) => (
            <div key={group.label} role="group" aria-labelledby={`${id}-${group.label}`}>
              <div className="search-group" id={`${id}-${group.label}`}>
                {group.label}
              </div>
              {group.options.map((option) => (
                <div
                  key={option.key}
                  id={optionId(option)}
                  role="option"
                  aria-selected={option === active}
                  className="search-option"
                  tabIndex={-1}
                  // Picking on mouse down keeps focus in the input, which the keyboard path relies on.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(option);
                  }}
                >
                  <span className="search-name">{option.name}</span>
                  <span className="search-detail">{option.detail}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
