import { useEffect, useRef } from "react";
import "./level-up.css";

export interface LevelUpSplashProps {
  open: boolean;
  level: number;
  rankTitle: string;
  totalXp: number;
  onDismiss: () => void;
}

/**
 * PROG-06: skippable level-up celebration. Never blocks work: Escape or Continue closes,
 * reduced motion disables the entrance animation, and the same text is announced to assistive tech.
 */
export function LevelUpSplash({ open, level, rankTitle, totalXp, onDismiss }: LevelUpSplashProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    buttonRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDismiss();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onDismiss]);

  if (!open) return null;
  return (
    <div className="m-levelup-layer" role="status" aria-live="polite">
      <div
        className="m-levelup"
        role="dialog"
        aria-modal="true"
        aria-label={`Level up to level ${level}, ${rankTitle}`}
      >
        <p className="m-levelup__eyebrow">Level up</p>
        <p className="m-levelup__level">{level}</p>
        <p className="m-levelup__rank">{rankTitle}</p>
        <p className="m-levelup__xp">{totalXp} total XP</p>
        <button ref={buttonRef} className="m-levelup__continue" type="button" onClick={onDismiss}>
          Continue
        </button>
      </div>
    </div>
  );
}
