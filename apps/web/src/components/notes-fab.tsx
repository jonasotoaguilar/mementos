import { useEffect, useRef, useState } from "react";
import type { NewAction } from "../new-menu-types.js";

const FAB_ACTIONS: { id: NewAction; label: string; icon: string; primary?: boolean }[] = [
  { id: "quick", label: "Quick note", icon: "✎", primary: true },
  { id: "note", label: "Note", icon: "📄" },
  { id: "checklist", label: "Checklist", icon: "☑" },
  { id: "task", label: "Task", icon: "✓" },
  { id: "reminder", label: "Reminder", icon: "⏰" },
  { id: "study", label: "Study card", icon: "▣" },
];

/**
 * UX-NAV-04 mobile Notes FAB: 56px cut-corner red plate with white plus when closed,
 * ink cut-corner plate with white X when open. Opening fans out a vertical speed-dial with
 * the six note-creation actions in PRD order; Quick note is the primary gold action.
 * Appears only on the Notes page at bottom:128px (position is enforced by CSS + App route check).
 */
export function NotesFab({ onAction }: { onAction: (action: NewAction) => void }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const firstActionRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    firstActionRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        previousFocus.current?.focus?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  function choose(action: NewAction) {
    setOpen(false);
    onAction(action);
  }

  return (
    <>
      {open && (
        <div className="notes-fab-layer">
          <button
            type="button"
            className="notes-fab-scrim"
            aria-label="Close create menu"
            onClick={close}
          />
          <div className="notes-fab-dial" role="menu" aria-label="Create in Notes">
            {FAB_ACTIONS.map((action, index) => (
              <button
                key={action.id}
                ref={index === 0 ? firstActionRef : undefined}
                role="menuitem"
                type="button"
                className={`fab-action${action.primary ? " is-primary" : ""}`}
                onClick={() => choose(action.id)}
              >
                <span className="fab-action__ic" aria-hidden="true">
                  {action.icon}
                </span>
                <span className="fab-action__lbl">{action.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      <button
        ref={buttonRef}
        type="button"
        className={`notes-fab${open ? " is-open" : ""}`}
        aria-label={open ? "Close create menu" : "Create in Notes"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span aria-hidden="true">{open ? "✕" : "＋"}</span>
      </button>
    </>
  );
}
