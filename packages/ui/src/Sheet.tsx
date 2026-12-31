import { useEffect, useRef, type ReactNode } from "react";
import "./sheet.css";

export interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** "sheet" slides from bottom (mobile), "dialog" is a centered paper dialog (web). */
  variant?: "sheet" | "dialog";
  footer?: ReactNode;
}

/** Accessible modal layer: traps Tab focus, closes on Escape/backdrop, restores focus to the opener. */
export function Sheet({ open, title, onClose, children, variant = "dialog", footer }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    const body = panel?.querySelector<HTMLElement>(".m-sheet__body");
    const firstInBody = body?.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    (firstInBody ?? focusable()[0] ?? panel)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      const nextIndex = event.shiftKey
        ? currentIndex <= 0
          ? items.length - 1
          : currentIndex - 1
        : currentIndex === items.length - 1
          ? 0
          : currentIndex + 1;
      event.preventDefault();
      items[nextIndex]!.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      openerRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="m-sheet-layer">
      <div className="m-sheet-backdrop" role="presentation" onClick={onClose} />
      <div
        ref={panelRef}
        className={`m-sheet m-sheet--${variant}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <header className="m-sheet__header">
          <h2 className="m-sheet__title">{title}</h2>
          <button
            className="m-sheet__close"
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
          >
            ×
          </button>
        </header>
        <div className="m-sheet__body">{children}</div>
        {footer ? <footer className="m-sheet__footer">{footer}</footer> : null}
      </div>
    </div>
  );
}
