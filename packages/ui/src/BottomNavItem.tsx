import { forwardRef, type ReactNode } from "react";
import "./bottom-nav-item.css";

export interface BottomNavItemProps {
  /** Visible label under the icon; stays visible in every state, including focus. */
  label: string;
  /** 24px icon (SVG) rendered above the label. */
  icon: ReactNode;
  /** Destination for navigation items; renders an anchor when provided, otherwise a button. */
  href?: string;
  /** Marks the current view (`aria-current="page"`). Does not change the visual focus by itself. */
  active?: boolean;
  /** Visual focus: the icon floats as a single red circle above the bar (one item at a time). */
  focused?: boolean;
  /** Numeric count badge (e.g. Inbox 3). */
  badge?: number | string;
  /** Accessible label override when the visible label is not enough (e.g. "Inbox, 3 captures"). */
  ariaLabel?: string;
  /** Click handler for button items or custom navigation. */
  onSelect?: () => void;
  className?: string;
}

type Ref = HTMLAnchorElement | HTMLButtonElement;

/**
 * Mementos mobile bottom-navigation item.
 * Visual spec: design/mementos-p5/19-view-profile.html (and 02/14-18).
 * - 24px icon + 11px label, both visible.
 * - `focused`: only the red 48px circle rises (24px above the bar top), no ring/border/shadow.
 */
export const BottomNavItem = forwardRef<Ref, BottomNavItemProps>(function BottomNavItem(
  { label, icon, href, active = false, focused = false, badge, ariaLabel, onSelect, className },
  ref,
) {
  const classes = ["mementos-nav-item", focused ? "is-focus" : "", className ?? ""]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span className="mementos-nav-item__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="mementos-nav-item__label">{label}</span>
      {badge !== undefined && badge !== "" && (
        <span className="mementos-nav-item__badge" aria-hidden="true">
          {badge}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <a
        ref={ref as React.Ref<HTMLAnchorElement>}
        className={classes}
        href={href}
        aria-current={active ? "page" : undefined}
        aria-label={ariaLabel}
        onClick={onSelect}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      className={classes}
      aria-current={active ? "page" : undefined}
      aria-label={ariaLabel}
      onClick={onSelect}
    >
      {content}
    </button>
  );
});
