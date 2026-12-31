import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BottomNavItem, Button } from "@mementos/ui";
import { api } from "../api.js";
import { listOutbox } from "../outbox.js";

export const NAV_ITEMS = [
  ["/today", "Today"],
  ["/inbox", "Inbox"],
  ["/notes", "Notes"],
  ["/search", "Search"],
  ["/projects", "Projects"],
  ["/knowledge", "Knowledge"],
  ["/study", "Study"],
  ["/calendar", "Calendar"],
  ["/profile", "Profile"],
  ["/templates", "Templates"],
  ["/workspace", "Workspace"],
  ["/settings", "Settings"],
] as const;

export type NavPath = (typeof NAV_ITEMS)[number][0];

const icon = (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
    <rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" />
  </svg>
);

export const DOCK_SECTIONS = [
  { id: "projects", label: "Projects", path: "/projects" },
  { id: "knowledge", label: "Knowledge", path: "/knowledge" },
  { id: "calendar", label: "Calendar", path: "/calendar" },
  { id: "profile", label: "Profile", path: "/profile" },
  { id: "workspace", label: "Workspace", path: "/workspace" },
] as const;

export type DockSectionId = (typeof DOCK_SECTIONS)[number]["id"];

export interface DockState {
  /** Fifth navbar slot: notes by default or a hub section chosen by the user. */
  lastSlot: DockSectionId | "notes";
  setLastSlot: (slot: DockSectionId | "notes") => void;
}

export function loadDockLastSlot(): DockSectionId | "notes" {
  const stored = typeof window !== "undefined" ? localStorage.getItem("mementos:lastSlot") : null;
  if (stored === "notes" || DOCK_SECTIONS.some((s) => s.id === stored))
    return stored as DockSectionId | "notes";
  return "notes";
}

export function saveDockLastSlot(slot: DockSectionId | "notes"): void {
  localStorage.setItem("mementos:lastSlot", slot);
}

/** UX-NAV-02: the fifth slot label/path for a given lastSlot state. */
export function lastSlotTarget(lastSlot: DockSectionId | "notes"): { label: string; path: string } {
  if (lastSlot === "notes") return { label: "Notes", path: "/notes" };
  const section = DOCK_SECTIONS.find((s) => s.id === lastSlot)!;
  return { label: section.label, path: section.path };
}

/** UX-NAV-03: hub grid entries — only sections outside the navbar, current destination hidden, Notes fills in when displaced. */
export function hubEntries(
  lastSlot: DockSectionId | "notes",
): { id: string; label: string; path: string }[] {
  const entries: { id: string; label: string; path: string }[] = DOCK_SECTIONS.filter(
    (s) => s.id !== lastSlot,
  ).map((s) => ({ id: s.id, label: s.label, path: s.path }));
  if (lastSlot !== "notes") entries.unshift({ id: "notes", label: "Notes", path: "/notes" });
  return entries;
}

export interface MobileNavProps {
  route: string;
  navigate: (to: string) => void;
  lastSlot: DockSectionId | "notes";
  onChooseSlot: (slot: DockSectionId | "notes") => void;
  onCapture: () => void;
}

/** Mobile bottom navigation implementing PRD UX-NAV-01..03 (straight paper bar, one floating red focus circle, hub grid). */
export function MobileNav({ route, navigate, lastSlot, onChooseSlot, onCapture }: MobileNavProps) {
  const [hubOpen, setHubOpen] = useState(false);
  const hubButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const last = lastSlotTarget(lastSlot);
  const entries = hubEntries(lastSlot);
  const isNotesRoute = route.startsWith("/notes");

  const activeSlot = isNotesRoute
    ? "notes"
    : DOCK_SECTIONS.find((s) => route === s.path || route.startsWith(`${s.path}/`))?.id === lastSlot
      ? lastSlot
      : lastSlot;
  // Focus: a navbar item owns focus when route matches it; the hub owns focus only while open.
  const focusToday = route === "/today";
  const focusInbox = route === "/inbox";
  const focusStudy = route === "/study";
  const focusLast =
    lastSlot === "notes" ? isNotesRoute : route === last.path || route.startsWith(`${last.path}/`);

  const closeHub = useCallback((returnFocus = true) => {
    setHubOpen(false);
    if (returnFocus) {
      const target = previousFocus.current ?? hubButtonRef.current;
      target?.focus?.();
    }
  }, []);

  useEffect(() => {
    if (!hubOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeHub();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [hubOpen, closeHub]);

  function openHub() {
    previousFocus.current = document.activeElement as HTMLElement | null;
    setHubOpen(true);
  }

  function choose(entry: { id: string; path: string }) {
    if (entry.id !== "notes") onChooseSlot(entry.id as DockSectionId);
    else onChooseSlot("notes");
    navigate(entry.path);
    closeHub(false);
  }

  void activeSlot;

  return (
    <>
      {hubOpen && (
        <div className="hub-layer">
          <button
            className="hub-scrim"
            type="button"
            aria-label="Close menu"
            onClick={() => closeHub()}
          />
          <div className="hub-grid" role="menu" aria-label="All sections">
            {entries.map((entry) => (
              <button
                key={entry.id}
                role="menuitem"
                className="hub-plate"
                type="button"
                onClick={() => choose(entry)}
              >
                {entry.label}
              </button>
            ))}
            <button
              role="menuitem"
              className="hub-plate hub-plate--red"
              type="button"
              onClick={() => {
                closeHub(false);
                onCapture();
              }}
            >
              Capture
            </button>
          </div>
        </div>
      )}
      <nav
        className="m-nav"
        aria-label="Mobile primary navigation"
        aria-hidden={hubOpen}
        inert={hubOpen ? true : undefined}
      >
        <BottomNavItem
          label="Today"
          icon={icon}
          href="#/today"
          focused={focusToday}
          onSelect={() => navigate("/today")}
        />
        <BottomNavItem
          label="Inbox"
          icon={icon}
          href="#/inbox"
          focused={focusInbox}
          onSelect={() => navigate("/inbox")}
        />
        <button
          ref={hubButtonRef}
          type="button"
          className={`m-nav-hub${hubOpen ? " is-open" : ""}`}
          aria-haspopup="true"
          aria-expanded={hubOpen}
          aria-label="Menu"
          onClick={() => (hubOpen ? closeHub() : openHub())}
        >
          <span className={`m-nav-hub__circle${hubOpen ? " is-focused" : ""}`} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24">
              <path
                d="M4 7h16M4 12h16M4 17h16"
                stroke="currentColor"
                strokeWidth="2.2"
                fill="none"
              />
            </svg>
          </span>
          <span className="m-nav-hub__label">Menu</span>
        </button>
        <BottomNavItem
          label="Study"
          icon={icon}
          href="#/study"
          focused={focusStudy}
          onSelect={() => navigate("/study")}
        />
        <BottomNavItem
          label={last.label}
          icon={icon}
          href={`#${last.path}`}
          focused={focusLast}
          onSelect={() => navigate(last.path)}
        />
      </nav>
    </>
  );
}

export interface SidebarProps {
  route: string;
  navigate: (to: string) => void;
  collapsed: boolean;
  onToggle: () => void;
  onOpenPalette: () => void;
}

/** Desktop Split Command rail: collapsible to an icon rail (270px ↔ 72px), never disappears. */
export function Sidebar({ route, navigate, collapsed, onToggle, onOpenPalette }: SidebarProps) {
  return (
    <nav className="side-rail" aria-label="Primary navigation" data-collapsed={collapsed}>
      <div className="side-rail__top">
        <a className="side-brand" href="#/today">
          <span aria-hidden="true">M</span>
          {!collapsed && <strong>Mementos</strong>}
        </a>
        <button
          className="side-toggle"
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
        </button>
      </div>
      <button className="side-search" type="button" onClick={onOpenPalette}>
        <span aria-hidden="true">⌕</span>
        {!collapsed && <span>Search · ⌘K</span>}
      </button>
      <ul className="side-links">
        {NAV_ITEMS.map(([to, label]) => {
          const active =
            to === "/notes"
              ? route.startsWith("/notes")
              : route === to || route.startsWith(`${to}/`);
          return (
            <li key={to}>
              <a
                href={`#${to}`}
                aria-current={active ? "page" : undefined}
                title={label}
                onClick={(event) => {
                  event.preventDefault();
                  navigate(to);
                }}
              >
                <span className="side-link__icon" aria-hidden="true">
                  ■
                </span>
                {!collapsed && <span>{label}</span>}
              </a>
            </li>
          );
        })}
      </ul>
      <button
        className="side-signout"
        type="button"
        onClick={async () => {
          await api.auth.logout();
          window.location.reload();
        }}
      >
        {collapsed ? "⎋" : "Sign out"}
      </button>
    </nav>
  );
}

export function useOutboxCount(): [number, () => void] {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => {
    listOutbox()
      .then((items) => setCount(items.length))
      .catch(() => {});
  }, []);
  useEffect(() => {
    refresh();
    const onOnline = () => refresh();
    window.addEventListener("online", onOnline);
    window.addEventListener("mementos:outbox", refresh);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("mementos:outbox", refresh);
    };
  }, [refresh]);
  return [count, refresh];
}

export interface PaletteAction {
  id: string;
  label: string;
  run: () => void;
}

/** Command palette: ⌘K/Ctrl+K, arrow navigation, Enter runs, Escape closes and restores focus. */
export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q.length === 0 ? actions : actions.filter((a) => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setIndex(0);
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="palette-layer">
      <div className="palette-backdrop" role="presentation" onClick={onClose} />
      <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
        <input
          ref={inputRef}
          className="palette__input"
          aria-label="Command or search"
          placeholder="Jump to… (type to filter)"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((i) =>
                filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length,
              );
            } else if (event.key === "Enter" && !event.metaKey) {
              const action = filtered[index];
              if (action) {
                event.preventDefault();
                action.run();
                onClose();
              }
            }
          }}
        />
        <ul className="palette__list" role="listbox" aria-label="Commands">
          {filtered.map((action, i) => (
            <li key={action.id} role="option" aria-selected={i === index}>
              <button
                type="button"
                className={i === index ? "is-active" : ""}
                onMouseEnter={() => setIndex(i)}
                onClick={() => {
                  action.run();
                  onClose();
                }}
              >
                {action.label}
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="palette__empty">No matches</li>}
        </ul>
      </div>
    </div>
  );
}

export function useNavigate(): (to: string) => void {
  return useCallback((to: string) => {
    window.location.hash = to.startsWith("#") ? to.slice(1) : to;
  }, []);
}

export { Button };
