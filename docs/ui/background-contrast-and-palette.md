---
title: background-contrast-and-palette
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Backgrounds, Contrast & Attention Guide

**Companion to:** `docs/ui/p5-asset-library.md` (assets, components, artboards)
**Related:** `docs/ui/persona5-visual-research.md` (reference principles), `design/system.md` (project tokens)

## 1. Palette and contrast (WCAG 2.2 AA)

Base tokens from `packages/ui/src/tokens.css`:

| Pair | Ratio | Use |
|---|---|---|
| ink `#0a0a0a` on paper `#f5f1e8` | **17.56:1** | body text, headings on paper plates |
| paper `#f5f1e8` on ink `#0a0a0a` | **17.56:1** | dark plates, rails, nav ink cut-out labels |
| white `#ffffff` on red `#e60012` | **4.80:1** | primary buttons, red plate labels |
| white on red-deep `#b00010` | **7.36:1** | weekend/holiday plates, red-deep blocks |
| red-deep `#b00010` on paper | **6.53:1** | focused nav label, links, small red meta on paper |
| gold `#ffd23f` on ink | **13.71:1** | XP/reward numerals, today tags, gold icons on dark |
| ink on gold | **13.71:1** | gold buttons/plates, today chips |
| ink on cyan `#35ddf0` | **11.5:1** | state plates, Easy rating, Saturday digits |
| meta-on-paper `#5a5752` on paper | **6.5:1** | secondary metadata on paper |
| meta-on-ink `#b8b4ab` on ink | **8.5:1** | secondary metadata on dark |

Non-negotiables:
- **Cyan is never body text on paper** (≈1.6:1). Use it for state, focus outlines, weekend/Saturday digits and selection cues only. On ink it is fine for large numerals/accents.
- **Golden yellow is never text on paper or red** (≈1.4:1 on paper, ≈3.2:1 on red). Use red-deep `#b00010` or ink on paper, and white on red. Gold is reserved for ink surfaces (13.71:1) or as a **background with ink text** (chips, today flags, hazard plates). This applies to `<code>` terms too: red-deep on paper, gold only on dark.
- **Hazard chrome is not a low-contrast stripe under text:** use a solid gold chip with ink text and a narrow red/ink hazard stripe on the left edge; blocked state also carries the word `BLOCKED`.
- Signal red `#e60012` is an action/focus colour: white text on red only at ≥16px bold or button labels (4.80:1); red-deep `#b00010` is the readable red on paper (6.53:1) for small text/labels.
- Text over any photograph/backdrop must sit on an opaque paper/ink plate or under a documented scrim (§2).

## 2. Backdrop + scrim recipes

All ten backdrops are dark, high-contrast illustrations; still, never place body copy directly on them.

| Page | Backdrop | Default scrim | Content protection |
|---|---|---|---|
| Today | subway platform | mobile `linear-gradient(180deg, rgba(10,10,10,.56), rgba(10,10,10,.80) 46%, rgba(10,10,10,.94))`; web left-to-right `rgba(10,10,10,.94) → .62` | opaque paper/ink cards; calm zone left (web) / top (mobile) |
| Inbox | torn letters | same ink gradient ≥ .56 → .94 | cards opaque; backdrop visible only in gutters |
| Notes | notebook | ink gradient (.56 → .94) | editor/list on paper; calm right (web) |
| Projects | blueprint | ink gradient (.72 → .94) + paper/ink cards | board columns are ink slabs with paper tickets |
| Study | classroom | ink gradient (.56 → .94) + diagonal scrim on web | preview paper card; focus desk remains visible in edges |
| Calendar | skyline | mobile `.56 → .94`; web `linear-gradient(180deg, rgba(10,10,10,.62), .30 42%, .56)` | digits carry ink + paper outlines; events on solid tags; schedule on paper panel |
| Profile | starburst | ink gradient (.62 → .94) + left-to-right darkening | portrait/name left, menu/detail blocks opaque |
| Workspace | train | ink gradient (.56 → .94) | cards opaque; windows stay in background |
| Capture | zap shards | `.88 → .70 → .90` diagonal | sheet is opaque paper |
| Title / Sign in | slabs | `.44 → .62 → .88` | sign-in card paper; icon/wordmark CTAs |

Techniques (available in `mementos-assets.css`):
- `.m-bg__scrim` default (ink gradient), `--soft` (top/bottom wash), `--focus` (radial focus on the content zone), `--blur` (`backdrop-filter: blur(10px) saturate(.6)` under modals/sheets), `.m-bg__dim` (`saturate(.45) brightness(.55)`).
- **Scrim floor:** under body copy keep the effective darkening at least ~70% (RGBA ink alpha ≥ .70) or place text on an opaque plate. Headings/large numerals (≥28px bold) may sit on ≥55% if they also carry ink/paper outlines and offset shadows (calendar digits).
- **Selective saturation:** keep the backdrop colour dirty but restful — blur + desaturate for modal overlays; do not raise saturation globally.
- **Vignette where text sits:** gradient darker at the calm zone; leave the evocative subject (skyline, notebook, classroom) visible in the opposite edge.

## 3. Attention hierarchy (each piece has a job)

Every screen must answer: **what is the one thing the eye lands on first, and what is second?**

1. **Primary focus (one per screen)** — the page's core object/action:
   - Today → Next up card + red **Start** / top-bar Capture on web.
   - Inbox → selected capture strip (cyan outline + gold offset) and red **Triage**.
   - Notes → note title + editor sheet.
   - Projects → In progress lane / active ticket (red Start? no — red is *New ticket* primary or selected hazard card); board lens focus.
   - Study → question card + rating strip; modes are secondary.
   - Calendar → day numerals (the whole grid) + today gold frame/spark.
   - Profile → portrait + ransom name, then focused command plate.
   - Workspace → spaces list (read-only trust surface).
   - Capture → input plate + red **Save capture**.
   - Title → Mk II mark + wordmark, then paper sign-in card.
2. **Secondary** — supporting data one step quieter (progress bars, lists, statistics on paper/ink plates, never red-dominant).
3. **Tertiary** — meta chips, mono timestamps, decorative halftone/slashes/sparks only at edges.

Rules that keep hierarchy intact:
- **Colour semantics:** red = primary action or current focus; gold = reward / XP / today; cyan = state/focus ring/weekend; ink/paper = reading surfaces. Do not paint multiple competing red cards per view (Profile's former red LV panel was moved to ink + gold; the calendar's right column is paper).
- **Size contrast:** display hierarchy jumps (page title/numeral 46–60px, card titles 17–23px, body 13–15px, mono meta 9–11px). Don't use three near-identical sizes for different ranks.
- **Position:** primary object top-left (LTR) or centre; avoid centring two equally loud blocks side-by-side.
- **Deformation limit:** tilt/ransom applies to chrome (titles, tabs, buttons, tags, short numerals). Reading zones stay level: note body, editor, facts grids, ledger rows, calendar schedule lists.
- **Contrast ratio over quantity:** one cyan outline + gold shadow pair marks selection; don't outline everything.

## 4. Mobile chrome rules

- **Locked nav** (from `19-view-profile.html` / `packages/ui/src/nav-item.css` / `mementos-assets.css`):
  - Straight 80px paper bar, top radius 20px, flush bottom; items centred (no raised item).
  - Focus: 56px red circle `top:-28px`, 68px ink cut-out disk `top:-34px`, label red-deep shifted down 14px, always visible. Menu hub uses only that focus circle — no spark badge.
  - **Dynamic last slot:** default Notes; picking a hub section (Projects, Knowledge, Calendar, Profile, Workspace) swaps it into this slot/focus and moves Notes into the hub grid. Today/Inbox/Study stay fixed; Capture is an action only.
  - All targets ≥44×48px; focus ring cyan 3px.
- **Hub menu scrim:** centre Menu opens 3×2 cut-corner plates above the bar over an ink scrim (~80% + blur 2px + saturate .55). Only the plates or the navbar remain clickable (content inert); tapping outside, Escape or Menu again closes and restores the previous focus slot.
- **Create menu (Notes FAB mobile / top-bar New web):** closed red plus plate ↔ open ink X plate; scrim covers content/FAB behind it; mobile fans six 38px round action icons with labels, web shows the same six in a 3×2 popover; forms open in a paper sheet (mobile) or paper dialog (web), date/time + Calendar sync and Project/Notebook/tags on every type; close via scrim/X/Cancel/Escape.
- **FAB placement:** 56px create-menu FAB at `right:14px; bottom:128px` inside a 390×844 frame — clears the tallest focus disk. Only on the mobile Notes page; web uses the top-bar New menu instead; no FAB on other pages.
- **Calendar mobile:** compact prev/next month buttons (44px hit area, 30px round paper plates), fixed weekday strip + auto 58px grid rows, 30px mixed-style digits with no overlap; below, the month list scrolls: default remaining from today (nearest first), day filter, same-day/month-title = whole month, today items flagged with gold ★ TODAY, event chips limited to STUDY/HOLIDAY. No unrelated level/XP data.
- **Motion/liveliness:** clickable days, arrows, hub plates, FAB actions, tabs, rails, buttons and cards get 120–160ms hover/active transitions (lift 1–3px, scale 1.02–1.08, colour/shadow shifts); all disabled under `prefers-reduced-motion`.
- **Cards:** opaque paper/ink surfaces with hard offset shadows (red for paper, gold for ink); never rely on transparency over backdrops for text.

## 5. Accessibility checks applied in the final proposals

- `:focus-visible` cyan 3px outline (+ ink ring on light surfaces) on every control, including nav items, tabs, arrows, buttons and inputs.
- `prefers-reduced-motion: reduce` disables transitions/animations in all artboards.
- Real semantics: `role="tablist"/"tab"/"tabpanel"` for Profile command menu, Study modes, Projects lenses; `aria-selected`, `tabindex` roving, arrow-key navigation; `aria-label` on icon buttons; calendar day buttons carry full date + holiday/today text; digit SVGs are decorative (`aria-hidden`).
- Editing Profile: form fields have labels, dialog is `role="dialog" aria-modal="true"`, Escape/backdrop closes and returns focus, save announces through `aria-live`.
- Colour is never the only cue: blocked tickets add hazard pattern + `BLOCKED` text; WIP shows text counters; today adds gold frame + spark; selected rows add shape (outline/shadow), not hue alone.

## 6. Review checklist (before calling an artboard done)

1. Run `node assets/tools/review-artboards.mjs <file>` → `errors=0`.
2. Open the PNG in `art/review/` (not just the code): look for clipped labels, overlapping plates, dead half-screens, nav/FAB collisions, and text on busy backdrop.
3. Check every phone/view answers: one primary focus, one red action max, secondary quieter, metadata mono small.
4. Verify contrast rules above (especially cyan/gold on paper) and that photos aren't carrying body text without a scrim/plate.
5. Confirm locked nav geometry (80px bar, 56px circle top −28, 68px ink disk top −34, label visible) and FAB placement (`bottom:128px`, on the mobile Notes page only; absent on web and all other pages).
