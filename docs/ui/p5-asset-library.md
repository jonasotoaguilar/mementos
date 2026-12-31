---
title: p5-asset-library
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Mementos P5 Asset Library v2

**Status:** delivered 2026-12-31 · **Owners:** primary asset session · **Consumers:** Mementos web + mobile UI
**Source of truth:** `assets/` · **Visual proof:** artboards 21–30 in `design/mementos-p5/`
**Companion doc:** `docs/ui/background-contrast-and-palette.md` (contrast, scrims, attention rules)

## 1. What ships

Everything lives under `assets/`. Re-run the builders after edits — do not hand-edit generated output.

| Folder / file | Contents |
|---|---|
| `icon/` | Mk II primary mark `mementos-icon-v2.svg` + ink / paper / mono / favicon / maskable variants, raster exports (`-512…-16.png`, `-ink-*`, `-paper-*`, `-favicon-*`, `-maskable-512`, `-hero-*`), `favicon.ico`, generated hero raster `mementos-icon-v2-hero.png` |
| `backgrounds/` | 10 page backdrops × 2 orientations: `bg-<page>.png` (mobile 941×1672, 9:16) and `bg-<page>-wide.png` (web 1672×941, 16:9) |
| `numbers/` | `ransom-0…9.svg` (deformed sticker digits) and `ink-0…9.svg` (level/stat numerals) |
| `calendar/` | `digit-{white,cyan,red}-0…9.svg`, `weekday-{mon…sun}.svg`, `month-december.svg`, `month-frame.svg` |
| `buttons/` | `btn-{primary,secondary,ink,gold,paper-cut,red-cut,ghost-underline,arrow-next,icon-square}.svg`, `fab-{capture,music,study,round}.svg`, `nav-label-plate.svg` |
| `text/` | Page stickers `sticker-{today,inbox,notes,projects,study,calendar,profile,workspace,capture}.svg`, `sticker-{level-up,saved,new,xp}.svg`, `rating-{again,hard,good,easy}.svg`, `tag-{scrum,fsrs,agent,draft}.svg`, `sticker-take-your-time.svg`, `wordmark-mementos-ransom.svg` |
| `icons/` | 37 angular 24px `currentColor` icons + `sprite.svg` |
| `decor/` | Speech-bubble frames (`bubble-*`), `zap-*`, `spark-*`, `burst-red.svg`, `torn-strip-*`, `torn-slit-frame.svg`, `panel-cut-*`, `ticket-stub.svg`, `stamp-frame.svg`, `ribbon-status.svg`, `arrow-skew.svg`, `cross-mark.svg`, `slash-bar.svg`, `key-chip.svg`, `divider-slash.svg` |
| `patterns/` | Halftone (ink/red/paper), star-maze, chevron, hazard, rings, notebook, blueprint tile SVGs |
| `mementos-assets.css` | Consumable component CSS: `.m-bg` + scrims, `.m-plate`, `.m-sticker`, `.m-btn`, `.m-fab`, `.m-nav`, `.m-rail`, calendar day utilities, textures, reduced-motion |
| `manifest.json` | Palette, fonts, per-category file lists, per-page backdrop paths, motifs and scrim recipes |
| `tools/` | Builders and review tooling (see §7) |

All SVGs are XML-valid, self-contained, no external URLs, and use only the project palette (`#0a0a0a`, `#f5f1e8`, `#ffffff`, `#e60012`, `#b00010`, `#35ddf0`, `#ffd23f`, meta text `#5a5752` / `#b8b4ab`).

## 2. Page backdrops

Ten original scenes, one per page/scene, generated with the image pipeline and shipped portrait + wide:

| Page | Mobile (9:16) | Web (16:9) | Motif |
|---|---|---|---|
| Today | `bg-today-subway.png` | `…-wide.png` | Empty subway platform, perspective rails, red safety line |
| Inbox | `bg-inbox-letters.png` | `…-wide.png` | Torn envelopes and paper scraps over ink |
| Notes | `bg-notes-notebook.png` | `…-wide.png` | Notebook page, pen, ink blot |
| Projects | `bg-projects-blueprint.png` | `…-wide.png` | Blueprint grid, hazard stripe, steel beams |
| Study | `bg-study-classroom.png` | `…-wide.png` | Empty night classroom, first-row focus desk |
| Calendar | `bg-calendar-skyline.png` | `…-wide.png` | Angular night skyline, red windows, deep crimson sky |
| Profile | `bg-profile-burst.png` | `…-wide.png` | Cut-paper starburst, halftone, ribbon |
| Workspace | `bg-workspace-train.png` | `…-wide.png` | Train interior, benches, lit windows |
| Capture | `bg-capture-zap.png` | `…-wide.png` | Red zap shards over ink |
| Title / Onboarding | `bg-title-slabs.png` | `…-wide.png` | Diagonal ink/paper/red slabs |

Each page entry in `manifest.json` records the motif and the recommended scrim/calm zone. Content always sits on opaque paper/ink plates on top of the backdrop; the backdrop never carries body text directly except the calendar digits, which have their own outlines and veil (see doc companion).

## 3. Components in `mementos-assets.css`

### Backgrounds and attention
- `.m-bg` + `.m-bg__scrim` (default ink gradient), `--soft` (top/bottom wash), `--focus` (radial focus), `--blur` (`backdrop-filter: blur + saturate(.6)`), `.m-bg__dim` (saturate .45 / brightness .55).

### Plates, stickers, buttons
- `.m-plate` (cut corner, paper/ink/red/gold variants, hard offset shadows).
- `.m-sticker` (deformed short labels; `--red`, `--paper`, `--gold`, `--cyan`, `--outline`). Use only for short headings/verdicts/numbers, never paragraphs.
- `.m-btn` primary red + `--secondary` / `--ink` / `--gold` (hover/pressed/disabled/focus-visible states, `currentColor` icons).
- `.m-fab` (56px default; ink/gold/round/sm variants; jagged capture plate). **Mobile only.**

### Locked mobile bottom navigation (`.m-nav`)
Matches `design/mementos-p5/19-view-profile.html` and `packages/ui/src/bottom-nav-item.css`:

| Token | Value |
|---|---|
| Bar | 80px tall, full-width straight paper panel, `border-radius: 20px 20px 0 0`, flush to bottom |
| Items | centred vertically in the bar (no raised-in-flow item), ≥44×48px targets, 11px display uppercase labels |
| Focus circle | 56×56px red circle, 16px padding, `position:absolute; top:-28px; left:50%`, `border-radius:50%`, no border/ring/shadow |
| Focus cut-out | 68px ink disk at `top:-34px` behind the red circle (`[aria-current="page"]::before`) |
| Focus label | red-deep `#b00010` on paper, shifted down 14px (`translateY(14px)`), always visible |
| Last slot (dynamic) | defaults to **Notes**; selecting a hub destination (Projects, Knowledge, Calendar, Profile, Workspace) replaces this slot's icon/label and focus; Notes moves into the hub grid while out of the navbar; Capture never takes a slot |
| Focus ring | cyan 3px outline for keyboard focus on items (offset 2px) |

The **centre Menu hub** opens a 3×2 grid of cut-corner plates anchored above the bar over a dark scrim (ink 80% + blur/desaturate). The grid lists **only sections outside the navbar** — Today, Inbox and Study never appear; the active hub destination is hidden and Notes appears in its place; Capture is always the red action plate. While open, only the plates or the navbar are clickable (background content is inert); tapping outside the plates, pressing Escape, or pressing Menu again closes it and returns focus to the previously focused slot. The open Menu button uses only the red focus circle — no spark badge.

Do not reintroduce the raised-in-flow variant (`margin-top: -44px`) or a skewed label plate — both were rejected in review. The only "disorder" allowed on the bar is the floating circle/cut-out.

### FAB placement rules (create menu, mobile Notes page only) + web top-bar New
- 56px capture FAB at `right: 14px; bottom: 128px` inside a 390×844 frame — above the tallest focus disk (circle/disk live between `bottom: 80px` and `bottom: 114px`) so it never collides with Menu or a rightmost page tab. FAB appears **only on the mobile Notes page**.
- **Closed vs open state:** closed = red cut-corner plate with paper rim and white plus (`buttons/fab-new-note.svg`); open = ink cut-corner plate with white X (`buttons/fab-new-note-open.svg`) — an unmistakable state change. The open button sits above the FAB layer scrim (`z-index:15`) while other pages keep it behind the hub scrim.
- **Speed-dial actions:** opening fans out 6 smaller **38px round** action icons with mono labels on the left (distinct from the 56px square FAB): Quick note, Note, Checklist, Task, Reminder, Study card. Quick note is the primary gold circle and opens the titleless capture sheet (Save to Inbox); the others open the typed create sheet.
- **Typed create forms:** date + time and checked **Sync to Calendar** for Task and Reminder; front/back + notebook/deck for Study card (stays DRAFT until reviewed); **every type** has Related Project, Notebook / deck and Tags. Close via Cancel/X, background scrim, Escape or submit.
- **Web parity (no FAB):** top-bar primary **New** button uses the same red-plus → ink-X state switch and opens the same six actions in the same order in a 3×2 popover (`25-web-final-v2.html`, plus static open-state showcase); `C` opens Quick note directly. Same field set in a paper dialog. Hub Capture plate opens the Quick note sheet as an action.
- No FAB on Today, Inbox, Study, Projects, Calendar, Profile, Workspace or Title; no header capture on Calendar.

### Calendar day digits
Use `calendar/digit-{white,cyan,red}-<n>.svg` (outline) plus variant sets `-tile-`, `-badge-`, `-slab-` per digit and colour. Colour rule (same on all surfaces):

1. Saturday (`dow === 6`) → `cyan`
2. Sunday (`dow === 0`) or workspace holiday → `red`
3. Everything else → `white`
4. Today adds a gold frame + gold spark (shape cue, never colour alone)

**Variety rule:** every day numeral mixes styles deterministically — outline, ink tile, round badge, slanted slab — with per-digit rotation (about ±13°), lift (±4px) and scale (0.94–1.06), so a two-digit day may pair two different looks (e.g. 16 = slab + outline, 31 = badge + outline). Weekday labels use `calendar/weekday-<id>.svg` (serif italic) plus `-display-`, `-sans-`, `-slab-` variants and vary lettering/rotation day by day. Digits keep their colour fill on every style (white/cyan/red); tiles/badges/slabs add an ink card with paper border so colour coding survives. On mobile the rotation/scale amplitude is reduced (~0.55×) and digits sized 32px for legibility; desktop uses 66px.

The mobile calendar uses a fixed header + weekday strip + prev/next month buttons (44px hit area, 30px round paper plates — `data-cal-prev/next`). The grid uses auto rows of 58px (5 or 6 weeks); digits are 30px on mobile with no negative overlap. The **month list** below scrolls (`overflow-y:auto; overscroll-behavior:contain; tabindex="0"`): **default = remaining items from today onward in the current month, sorted nearest-first**; tapping a day filters to that day (empty state explains how to return); tapping the same day again or the month title toggles the whole current month; changing month resets the filter and shows that month. Today items carry a gold `★ TODAY` flag and highlighted card. Events chips in cells are limited to meaningful labels (STUDY · 12 on today, HOLIDAY) — never per-day counts. Day cells are `<button>` elements whose `aria-label` carries the full date and holiday/today status; digit SVGs/imgs are decorative. **Context rule:** no level/XP/streak metadata on Calendar (date/event context only); every page header/card must serve that page's purpose.

## 4. Interactive patterns delivered as artboards

| Pattern | Artboard | Notes |
|---|---|---|
| Mk II icon system | 21 | Variants, sizes, surfaces; raster exports verified |
| Full asset sheet | 22 | Every category in one reference board |
| Backdrop + scrim gallery | 23 | 10 pages × 2 orientations, scrim lab |
| Nav / rail / FAB components | 24 | Live nav demo, command stack (non-overlapping), FAB rules |
| **Final proposal web (all 8 rail views)** | 25 | Interactive rail switching + backdrops, top-bar **New** creation menu (same 6 types as mobile) + create dialog, Quick note capture sheet, Profile command menu, Study modes, Projects board, Calendar; static open-state showcase for New menu and Reminder dialog |
| **Final proposal mobile (hero trio)** | 26 | Today / Notes / Study, locked nav, Notes create FAB (closed red plus → open ink X, 6 typed actions + sheet) |
| Calendar v2 | 27 | Desktop skyline calendar + mobile fixed grid + prev/next month + default-remaining list, day filter, whole-month toggle, today flags, scrollable month list |
| **Mobile all-views atlas (13 scenes)** | 28 | Today, Inbox, Notes, Projects, Study, Calendar, Profile, Workspace, Capture, Menu hub (open), Title, Notes FAB menu (open), Reminder create sheet |
| **Profile v2 — command-menu dossier** | 29 | Editable name/handle/birthday/derived age/timezone/bio; 5 menu tabs drive a separate detail block; web + mobile, real dialog + keyboard arrows |
| **Study & Projects v2** | 30 | Study: 7 modes drive preview, reveal answer, FSRS ratings with interval + XP hints. Projects: Board / Backlog / Roadmap / Ticket lenses, WIP counters, independent Blocked flag, linked-note ticket + publish guard |

### Dynamic hub menu and last navbar slot (artboards 26–30)
- The last navbar slot defaults to Notes and becomes the active destination (Projects, Knowledge, Calendar, Profile, Workspace) when picked from the hub; the previous occupant (Notes) moves into the hub grid at that same position. The grid always contains 6 plates: the 5 non-navbar destinations + Capture; Today/Inbox/Study never appear and Capture never takes a slot.
- Hub button opens the menu while focused (spark cue ≤11px so it never touches the Capture plate); selecting a destination focuses that slot; closing restores focus. Background content gets `inert`; scrim click/Escape/Menu closes.

### Profile command-menu structure (artboard 29)
- **Identity block:** cut-paper portrait, ransom display name, meta chips (birthday, derived age, timezone), primary `Edit profile` dialog (updates name, handle, birthday, derived age, timezone, bio across desktop and mobile; save announces `Profile saved`).
- **Menu + detail:** all five sections visible as tilted command plates (`Identity`, `Attributes`, `Progression`, `Medals`, `Ledger`). Focused plate = red surface + cyan outline + gold offset; its content renders in the separate detail block (real `role="tablist"`/`tab`/`tabpanel`, ↑↓/Home/End, `aria-selected`). No text is covered by another plate.

### Study structure (artboard 30 / PRD STUDY-01..06)
- 7 session modes visible as command plates: Review (FSRS), Quiz (practice testing), Free recall (active recall + self-explanation), Practice (worked examples), Focus (single deck, no timers), Mixed (interleaving), Exam simulation (timed, no feedback until submit). Focused mode updates the preview brief.
- Session preview card: `Question 1 / 12`, source reference chip (`FSRS scheduler · ch. 3 · p. 142`), `Reveal answer` toggle (`aria-expanded`), draft stamp for agent cards, FSRS rating plates with intervals and XP (`Again 1d·0 XP`, `Hard 3d·4 XP`, `Good 7d·8 XP`, `Easy 14d·12 XP`).
- Progress by topic from review records (never time spent); deck health strip (78% mature, 5 leech cards); notebooks list.

### Projects structure (artboard 30 / PRD PROJ-01..04, GH-03..05)
- Project tabs: Overview, Notes, Issues, Roadmap, Activity, Settings.
- Issue lenses (interactive tabs): **Board**, **Backlog**, **Roadmap**, **Ticket**.
- Kanban columns: Backlog → Ready → In Progress → Review → Done; WIP counters shown as explicit text (e.g. `WIP 2 / 3`) with a text warning when relevant; **Blocked** is an independent hazard chip (not a column, never colour alone).
- Tickets show mono id, title, priority letter S/M/L, labels, deadline. Selected card uses cyan outline + gold offset.
- Ticket detail keeps the body in the linked note, lists relationships, GitHub issue sync, and a publish card that warns and previews selected public content only.

## 5. Icon acquisition and variants

- Primary: `icon/mementos-icon-v2.svg` (red cut-corner tile, ink diagonal band, halftone, ring arcs, chunky slanted cream M with ink offset shadow, gold 4-point spark).
- Use `-ink.svg` on paper/light surfaces, `-paper.svg` on dark photo backdrops, `-mono.svg` for single-colour print, `-favicon` sizes for browser tabs, `-maskable-512.png` for PWA (safe-zone padding included).
- Raster set generated by `tools/render-icon.mjs` (Chromium CDP + canvas; no npm dependencies). `favicon.ico` contains 16/32 px PNG entries.

## 6. Fonts and colour

- Display: `Impact, "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif` — short headings, stickers, numbers only.
- Serif italic accents: `Georgia, "Times New Roman", serif` — emphasis words like *rebuilt*, *permanent*.
- Body: system-ui stack, 13–15px; Mono: `"Courier New", ui-monospace` for metadata and IDs.
- Colour roles: red = primary action / current focus; gold = reward, XP, today; cyan = state/focus ring, Saturdays (never body text on paper); red-deep = weekend/holiday, links; ink/paper = reading surfaces.

## 7. Regeneration and review

All commands run from the repo root:

```bash
# SVG/CSS/manifest asset library (191 files)
node assets/tools/build-assets.mjs
# Icon PNG/ICO exports
node assets/tools/render-icon.mjs
# Artboards
node assets/tools/build-sheet-and-components.mjs   # 22 + 24
node assets/tools/build-backgrounds-gallery.mjs   # 23
node assets/tools/build-final-proposals.mjs       # 25 + 26 + 27
node assets/tools/build-mobile-atlas.mjs          # 28
node assets/tools/build-profile-v2.mjs            # 29
node assets/tools/build-study-projects-v2.mjs     # 30
# Screenshots + JS error check + design.json sync (artboards 21–30)
node assets/tools/review-artboards.mjs
```

Notes:
- `21-icon-v2.html` is maintained directly; `render-icon.mjs` uses the cached Chromium at `/home/sv-home/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome`.
- Artboards must stay self-contained: inline CSS/JS/SVG, only relative `./assets/...` paths, no external URLs, system fonts.
- Every artboard must pass `review-artboards.mjs` with `errors=0`; inspect the screenshot in `art/review/` for clipping/overlap before declaring done (the review report includes heights and counts).

## 8. Using the library in product code

- Import `mementos-assets.css` (or copy the relevant block into the app stylesheet) and use the CSS classes for interactive controls; use the SVGs for static illustrations, empty states, stickers and frames.
- Keep page backdrops behind `.m-bg` + scrim; content always on opaque plates.
- Locked nav: either reuse `.m-nav` directly or mirror the token table in §3 exactly; keep `aria-current="page"` for the focused item and `aria-label`/visible label for every slot.
- Mobile FAB: create-menu component on the **Notes page only**, `bottom: 128px` in the 390×844 mock scale; web uses the top-bar **New** menu instead (same six actions, same order).
- Calendar: generate digit elements from the three colour sets using the rule in §3; put month notes in the scroll region under a fixed calendar.

## 9. Known limits

- Backdrops are raster PNG masters (no layered source); regenerate with the image pipeline before re-exporting if art direction changes.
- Background contrast is content-dependent — always keep opaque plates under body copy and follow `docs/ui/background-contrast-and-palette.md`.
- `wordmark-mementos-ransom.svg` is short-label lettering only; do not use it for long headings.
- Interactive artboards are prototypes (no persistence); `Edit profile` updates the local demo state only.
