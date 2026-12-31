# Mementos design system

Source of truth: `packages/ui/src/tokens.css` (also consumed by `packages/ui/src/bottom-nav-item.css`). Synced 2026-12-31 by gentle-design design-system sync. Only values present in the sources are recorded below.

## Colors

| Token | Value | Usage | Source |
|-------|-------|-------|--------|
| `--mementos-ink` | `#0a0a0a` | Primary dark surface, body ink, outlines, nav icon default | `packages/ui/src/tokens.css` |
| `--mementos-paper` | `#f5f1e8` | Level paper surface, nav bar background, light text on ink | `packages/ui/src/tokens.css` |
| `--mementos-white` | `#ffffff` | Maximum-contrast light surface and text | `packages/ui/src/tokens.css` |
| `--mementos-red` | `#e60012` | Primary accent: plates, focus circle, active state, red chrome (white text 4.80:1) | `packages/ui/src/tokens.css` |
| `--mementos-red-deep` | `#b00010` | Red text on paper (6.53:1) and deep red panels | `packages/ui/src/tokens.css` |
| `--mementos-cyan` | `#35ddf0` | Focus-visible ring, highlights; never body text on paper | `packages/ui/src/tokens.css` |
| `--mementos-gold` | `#ffd23f` | Badges, rewards, sparks, level tag, nav focus label on ink (13.71:1 on ink) | `packages/ui/src/tokens.css` |
| `--mementos-meta-on-paper` | `#5a5752` | Muted metadata text on paper | `packages/ui/src/tokens.css` |
| `--mementos-meta-on-ink` | `#b8b4ab` | Muted metadata text on ink | `packages/ui/src/tokens.css` |

## Typography

| Token | Value | Usage | Source |
|-------|-------|-------|--------|
| `--mementos-font-display` | `Impact, "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif` | Headlines, nav labels, ransom/sticker type | `packages/ui/src/tokens.css` |
| `--mementos-font-body` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | Body copy and UI controls | `packages/ui/src/tokens.css` |
| `--mementos-font-mono` | `"Courier New", ui-monospace, SFMono-Regular, Menlo, monospace` | Metadata, badges, counters | `packages/ui/src/tokens.css` |

## Spacing

No spacing tokens are declared in the sources.

## Radius

No radius tokens are declared in the sources. `packages/ui/src/bottom-nav-item.css` sets the focused nav icon to `border-radius: 50%` (full circle).

## Shadows

No shadow tokens are declared in the sources. `packages/ui/src/bottom-nav-item.css` uses `box-shadow: 0 0 0 2px var(--mementos-ink)` on `:focus-visible` only.

## Motion

No motion tokens or durations are declared in the sources.

## Component rules

- `.mementos-nav-item` — mobile bottom-navigation item: flex column, centered, `min-height: 48px`, `min-width: 44px`, `padding: 8px 2px`, paper background, meta-on-paper text, display font 11px / 700 / 0.06em uppercase, no border, cursor pointer (`packages/ui/src/bottom-nav-item.css`).
- `.mementos-nav-item:focus-visible` — 3px cyan outline, 2px offset, 2px ink box-shadow ring.
- `.mementos-nav-item__icon` — 24px, ink color, 4px above the label.
- `.mementos-nav-item__label` — always visible, never hidden by focus.
- `.mementos-nav-item__badge` — gold background, ink text, 1.5px ink border, mono 11px/700, offset top-right.
- `.mementos-nav-item.is-focus` — the icon becomes an absolute 48px red circle raised above the bar with no ring, border, or shadow.
