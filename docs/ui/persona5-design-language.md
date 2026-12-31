---
title: persona5-design-language
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Mementos — Persona 5 Design Language

> Status: Working design guide for the `mementos-p5` direction. It owns the shared tokens, composition rules and component blueprints used by the desktop, mobile and atlas artboards and, later, by `packages/ui`.
> Reference inputs: PRD.md, the 17 Persona 5 menu reference images supplied by the user, and the web research listed below.

## 1. Research findings

| Source | What it establishes | Use in Mementos |
|---|---|---|
| Persona Central, *Panel on the Concept and Development Behind Persona 5's UI* (CEDEC+KYUSHU 2017 session with UI lead Masayoshi Sutoh and producer Kazuhisa Wada) — https://personacentral.com/persona-5-panel-concept-development-ui/ | Main color is decided first; P5 red dominates with almost no sub-colors; a white line drawn through the center guides the eye; a lighting hierarchy (bright = important, dim = secondary) keeps the busy design readable; the concept is "pop punk" — pop is mass-oriented, punk is anti-establishment. | One signal red + ink + paper. Cyan and gold are functional markers, never decoration. Use brightness hierarchy (active plate bright, inactive dim) instead of extra colors. |
| Mechanics of Magic, *Visual Design of Games: Persona 5* — https://mechanicsofmagic.com/2022/04/23/visual-design-of-games-persona-5/ | Size, color, contrast, typography, alignment and proximity carry the hierarchy; the selected menu item grows and takes a cyan accent; blocky outlined type stays legible. | Selected items get a larger, brighter plate with a cyan notch. Lists keep one strong left edge for labels and numbers. |
| indienova, *浅谈 Persona5 UI #1：How Pop X Punk?!* — https://indienova.com/indie-game-development/p5-ui-design/ | "Ransom-note" collage typography: mixed sizes, tilts, serifs, cases and background plates, unified by black/white. | Page titles and empty states may mix up to two cuts (display + serif cut). Body text never uses collage treatment. |
| Medium (Jordan Samson), *Persona 5 Menus: With Personality and Readability* — https://medium.com/@fruitcupkun/persona-5-menus-with-personality-and-readability-d6db2e0b253e | Split black/white and red fields, thick outlined display type, cyan cursor highlight, illustration/anchor marking the mode. | Shell uses ink/paper split; red marks the active mode; one oversized anchor per screen (date stamp, rank, title). |

### Reference image read-out (the 17 supplied menus)

1. **Request/progress table** — tilted stacked tabs, `DONE!` ghost stamps, oversized rank letters, red progress bar, split black/red/white background.
2. **Mementos items/cognition** — tilted white-framed plates over a star field, speech bubble, hard black stat plates.
3. **Confidant ability screen** — oversized rank numeral, red selected row, red description panel with cut corner.
4. **Items list** — selected row becomes a yellow spear-banner; rows tilt slightly; ink description calm at lower left.
5. **Command menu** — huge red slash and white hand silhouette; stacked, individually tilted command labels; chevron collage in a corner.
6. **Mementos depths map** — circular red map, black city silhouette, chained area plates, red "Entrance" plaque with cyan accent.
7–12. **Manual pages** — red pages, white header bars, tilt and callouts without losing section clarity.
13. **Contents** — concentric red/black rings, halftone centre, labels rotated around the ring.
14. **Help menu** — overlapping outline tabs, red active plate, red selected bar with bullets, diagonal white guide lines.
15. **Persona equip** — ink/red cut panel behind a bright foreground card; tilted rows; red slash footer.
16. **Gameplay HUD** — tilted date stamp ("10/16 SUNDAY"), title label, corner HUD that never covers the scene.
17. **Confidant list** — stacked tilted rank rows, cyan selection marker, huge tilted "Command".

**Patterns extracted (ordered chaos):** every screen has one clear reading axis and one clear focus; plates tilt 2–6° around a level baseline; the loudest collage sits at the edges or in headers; lists remain aligned once you look past the plates; red, black and paper do almost all the work; cyan marks the cursor, never a paragraph.

**Second reference batch (2026-12-28):** city calendar with oversized tilted date stickers (14–19 + weekday strips); timetable grid with collage lettering and paper course plates on an ink grid, red/cyan break bands; December month calendar with ransom-note month and weekday titles and tilted numeral plates (weekend cyan, Sunday red, only on dark); tilted date sticker "10/31" with red border and binding rings; compact HUD stack (`4/9 SATURDAY`, `9:26`, `70°F Morning`); radial battle command plates around the character; battle HUD with oversized skewed "Showtime!" + HP/SP bars; main menu (SKILL / EQUIP / ITEMS / PERSONA / STATS / BOND / REQUEST / SYSTEM, currency) with stacked angled labels; level-up stats panel (LV 2, NEXT LEVEL 9, HP/SP bars, TOTAL EXP); yellow "Level Up!" splash with starburst and LV before/after plates; character/PERSONA page and skill select (Lv 16, NEXT LEVEL 2774, trait/attribute plates, SP cost plates); party list (level + HP/SP rows with cyan selection); fusion menu and recipe counters (Have / Need).

**Patterns from the second batch:** dates, level and progression screens each use **one oversized numeral anchor** (date, LV, due count) paired with small mono context labels and right-aligned numeric columns; calendar/date numerals may tilt as stickers, but month grids stay level and scannable; weekend/selection accents (cyan/red) live on ink, never as body text on paper; celebrations use yellow display lettering + starburst while normal feedback stays red/white/ink. Mementos adopts the numeral/plate hierarchy and the celebration, not the dense character art or the original game's assets.

**External menu demo (https://ant-8.github.io/persona-menu/, repo github.com/ant-8/persona-menu):** a fan-made interactive menu built with the "Uni" framework. Verified from its repository: preloaded video backgrounds for screen transitions, hover/select sound files plus a looping background `trackAudio` (volume 0.3), and distinct Init/Intro/Await/Load/Game/Config screens. The repo ships original game art/audio — **do not copy any of it**. What we borrow: screen-transition choreography (load → intro → menu), optional interface sounds/ambient loop driven by token-based UI sound assets, gamepad/keyboard prompts, and a persistent audio toggle; in Mementos all media must be original or CC0/CC-BY and the sound is opt-in.

## 2. Translation principles

1. **Loud chrome, calm content.** Navigation, headers, empty states, stamps and session summaries carry the Persona 5 composition. The long-form reading and editing surface is a level paper sheet: 15–16px body, 1.6 line-height, no skew, no halftone.
2. **One focus per screen.** Exactly one bright plate / oversized anchor (date stamp, page title, active row). Everything else recedes using brightness, not extra colors.
3. **Pattern inside disorder.** Skew lives on chrome plates (tabs, buttons, nav, date, cards' outer silhouette); text inside is rotated at most 3–4° or kept level. Skew never exceeds 3° on mobile, and never applies to body rows, forms or the editor.
4. **Guide lines.** A 2px diagonal rule or red slash appears only to separate major regions or lead the eye in a header/empty state; never through text.
5. **Hard edges only.** 2px ink or paper borders and solid offset shadows (`4px 4px 0`). No blurred shadows, no glassmorphism, no gradients except the halftone dot pattern.
6. **No copyrighted artwork.** Evoke the visual language with type, geometry, halftone, stars and plate composition. Never ship Persona 5 logos, characters, UI screenshots or asset rips.

## 3. Color tokens

| Token | Value | Role and contrast rules |
|---|---|---|
| `--ink` | `#0A0A0A` | Primary dark surface, body text on paper (17.56:1). |
| `--paper` | `#F5F1E8` | Calm content sheet, light text on ink. |
| `--white` | `#FFFFFF` | Pure white plates/highlights; 19.8:1 on ink. |
| `--red` | `#E60012` | Signal red: active plates, primary buttons, slash. White text on red = 4.80:1 (AA); black text on red only for large/bold display (4.12:1). |
| `--red-deep` | `#B00010` | Red surfaces carrying small text or red text on paper (6.53:1 on paper; 7.36:1 with white). |
| `--cyan` | `#35DDF0` | Cursor, selection notch, focus ring. On ink 12.02:1. Never text on paper (1.46:1). |
| `--gold` | `#FFD23F` | Stars, priority/due markers, today flag. Black text on gold 13.71:1; never gold on paper (1.28:1). |
| `--meta-on-paper` | `#5A5752` | Secondary metadata on paper (6.38:1). |
| `--meta-on-ink` | `#B8B4AB` | Secondary metadata on ink (9.57:1). |

Usage ratio: about **70% ink/paper structure, 20% red, under 10% cyan/gold functional accents**. Status is never color alone: pair every stamp with a readable label and a distinct shape.

## 4. Typography

Artboards and prototypes use system stacks only. Production should bundle open-licensed fonts (verify licences first): Anton or Bebas Neue for display, Playfair Display italic for the serif cut, Inter for body, JetBrains Mono for code/numerals.

| Role | Stack | Rules |
|---|---|---|
| Display / headings | `Impact, "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif` | Uppercase, condensed, tight; permits italic skew `-4deg` to `-7deg` and a 1–2px ink or paper offset shadow. Used for page titles, dates, rank letters, button labels. |
| Ransom cut (accent) | `Georgia, "Times New Roman", serif` | Italic uppercase on a contrasting plate, at most one or two words per composition. |
| Body / UI | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | 15–16px body, line-height 1.6, 13–14px controls, regular weight. Never skewed; ink on paper. |
| Mono / numerals | `"Courier New", ui-monospace, SFMono-Regular, Menlo, monospace` | Dates, timestamps, counts, IDs, code, keyboard hints. Tabular feel, uppercase for labels. |

Scale: 12 / 13 / 14 / 15 / 17 / 22 / 30 / 44 / clamp(2.5rem, 6vw, 4.5rem). Labels use 11–12px bold uppercase with 0.06–0.08em tracking. No text role disappears below 12px in app content (illustrative wireframe captions may use 11px).

## 5. Spacing, shape and surfaces

- **Spacing**: 4px base — 4, 8, 12, 16, 24, 32, 48, 64. One clear left edge per list.
- **Skew**: `transform: skewX(-8deg)` or `rotate(-1.5deg)` on plates/tabs; selected tab may sit `-2deg`. Content inside counter-skewed or level.
- **Cut corner**: `clip-path: polygon(0 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%)` or top-right cut; cut sizes 10–18px.
- **Borders & elevation**: 2px solid ink/paper; hard offset shadow `4px 4px 0 var(--ink)` (on paper) or `4px 4px 0 var(--paper)` / `var(--red)` (on ink). No blur.
- **Halftone**: `background-image: radial-gradient(circle, currentColor 1.3px, transparent 1.5px); background-size: 7px 7px;` as a small accent block (corner, behind a star, edge fade), `aria-hidden`, never behind body copy.
- **Starburst**: inline SVG 10–14 point jagged star, red or gold with ink outline, used for "new", confirm alerts, session complete. Never a control affordance by itself.
- **Hazard stripes**: repeating 45° ink/red or ink/gold stripes for Blocked and destructive confirm. Always paired with a text label.
- **Radii**: 0px by default; 2–4px only on inputs if needed for readability. No pill shapes except small tag chips (still squarish, 2px radius).

## 6. Motion system (curated)

One coherent set, chosen from the user's list; do not add motion that is not in this table. Motion explains a change; it never decorates idle screens or delays work.

| Name | Used for | Recipe |
|---|---|---|
| Plate morph | Active tab / nav / segmented-control indicator moving between items | Animate the active plate's transform and width to the target rect, 220ms `cubic-bezier(0.2, 0.9, 0.25, 1)`; keep the skew and cut edges. No bounce. |
| Slide-in (sheet / drawer / dialog) | Mobile bottom sheet, side drawer, dialogs | Sheet `translateY(100% → 0)`, drawer `translateX(-100% → 0)`, 320ms `cubic-bezier(0.16, 1, 0.3, 1)`; backdrop fade 200ms; sheets support drag-to-dismiss; focus moves in, Escape closes and returns focus. |
| Scale + fade | View/tab content swap, card enter, list stagger | `opacity 0 → 1`, `scale 0.98 → 1`, 160–200ms; stagger 30ms, max 6 items. No movement beyond 8px. |
| Spring pop | Button/FAB press, chip toggle, rating select, bookmark/favorite, confirmation | Scale `0.94 → 1.03 → 1` in 240ms (never over 300ms). Only one popped element at a time. |
| Card swipe | Study flashcard deck | Pointer drag rotates the top card ±6°; release beyond 96px or 0.5 px/ms flies it out (translateX ±110%, rotate ±14°, opacity 0.7→0, 220ms) and the next card scales `0.94 → 1` (220ms) with a small spring pop. Keyboard arrows and the rating buttons run the same exit. Swipe directions: left = Again, right = Good, up = Easy, down = Hard. |
| Liquid blob | **Only** the active-item indicator in the mobile notch bar / compact icon rail | One soft red blob (`border-radius: 45% 55% 52% 48% / 52% 46% 54% 48%`), `aria-hidden`, morphs its width/position between items over 260ms. Never used on text, buttons, images, backgrounds or page transitions. |
| Skeleton loading | Notes list, search results, study dashboard, editor load | Hard-edged plate silhouettes at final layout size (ink bars on paper / paper strips on ink); 1.4s opacity pulse `0.55 → 1`, no gradient shimmer; if loading exceeds 4s show "Still loading…". Cards fade/scale in on arrival. |
| Morph (layout) | Sidebar expanded ↔ compact, inspector show/hide | Width transition 200ms `cubic-bezier(0.2, 0.9, 0.25, 1)`; content crossfades; while dragging the resize handle width changes immediately with no transition. |

**Deliberately excluded:** watery/liquid full-page effects, parallax, hover wobble on every card, infinite decorative loops, confetti, count-up animation on every number, scroll-jacking, and autoplay audio. A Level Up celebration uses one controlled spring pop + starburst, not a barrage.

**Reduced motion:** `@media (prefers-reduced-motion: reduce)` removes travel, rotation, stagger and pulse; states stay clear through color/shape/content change (cards replace instantly, sheets appear, skeletons are static, blob becomes a static plate). Never gate information on animation; audio has its own explicit mute control.

## 7. Focus and interactive states

- **Focus visible**: `outline: 3px solid var(--cyan); outline-offset: 2px; box-shadow: 0 0 0 2px var(--ink);` (works on ink and paper; the ink halo keeps the cyan visible on paper).
- **Selected**: paper-on-ink or red plate, label weight increase and position. **Never add a vertical cyan/blue stripe or notch inside a red active plate** — the user rejected that motif repeatedly; cyan is only for focus rings, sync dots and data accents.
- **Hover**: plate brightens to white or shifts 2px; no layout shift.
- **Disabled**: `--meta-on-ink` / `--meta-on-paper` text, no shadow, `cursor: not-allowed`, explanation text nearby.
- **Targets**: 44×44px minimum on mobile and for all icon buttons; 36px minimum for desktop dense controls.

## 8. Component blueprints

- **App shell (desktop ≥1200px)**: ink rail 232–256px; ink top bar 56–64px with paper search plate (`⌘K` hint) and red Capture button; ink canvas with one paper content sheet (cut corner, hard ink border); ink right inspector 288–312px; optional note-tabs strip (tilted plates, active red).
- **Navigation item**: display uppercase label + optional count in mono; inactive on ink uses paper text; active is a red plate rotated `-1.5deg` with white text and no stripe/notch inside it, `aria-current="page"`.
- **Tabs / segmented plates**: overlapping outline plates (like the Battle / Dungeon / Daily Life reference); active plate red with white text; keyboard arrow support in production.
- **Date stamp**: tilted paper or white plate: big condensed month/day (`12/28`) + ink weekday strip (`MONDAY`) or red weekday block; one corner star; accessible name with full date. Compact mobile variant keeps month/day at 28–36px.
- **Status stamps**: `DONE!` as diagonal ghost stamp behind completed rows; Kanban states = Backlog (outline plate), Ready (paper plate, ink text), In progress (red plate, white text), Review (gold plate, ink text), Done (ink plate, paper text + star); Blocked = hazard stripes + labeled `BLOCKED` chip independent of status.
- **Priority / rank**: oversized letter (A/B/C/D) in display type with a text label (`A · High`), gold only on ink; never the only signal.
- **Cards**: squarish plate, 2px border, cut corner, hard shadow; metadata in mono uppercase; hover lifts 2px (shadow grows 2px). Variants: ListStrip (level rows for tasks/notes), KanbanCard, TemplateCard, Flashcard (front ink/paper question, back paper with answer + source reference), EventPlate, StatPlate (big number + short label, only for actionable facts).
- **Buttons**: Primary = red plate, white bold display label, skew −4°, hard shadow; Secondary = paper plate with ink border on paper, or outline paper on ink; Ghost = text + underline offset; Destructive = red-deep plate with hazard stripe edge, label states the action ("Delete permanently"); Icon button = 44px square plate with accessible name; FAB (mobile) = 56px red plate, cut corner.
- **Inputs**: paper field, 2px ink border (cut corner optional), 14–15px body; label above in bold small caps; hint and error text below; error is red-deep text + `!` prefix, never color alone. Search field: mono shortcut plate `⌘K` or `/` on the right.
- **Checklist / checkbox**: 20px star/square plate; checked = ink plate with gold star/check and a line-through on task text (with visible "Done" via screen-reader label).
- **Dialogs & sheets**: paper sheet, ink border, red title plate cut diagonally, starburst icon only on destructive confirms; explicit action labels; safe action receives initial focus; Escape closes; focus returns to trigger. Mobile: bottom sheet with cut top corners, `env(safe-area-inset-bottom)`.
- **Command palette / search overlay**: ink backdrop with centered paper plate; mono shortcut hints; grouped results (Notes, Projects, Tickets, Flashcards, Actions); active row = red plate.
- **Flashcard + rating bar**: full-focus session screen: progress plate top ("7 / 20"), big paper card, source line (`FSRS scheduler · ch. 3`); after reveal: Again (red-deep), Hard (outline), Good (red), Easy (gold-on-ink text) with interval hints in mono. Rating values always visible as text.
- **Kanban**: columns as ink slabs on paper; column head = display title + WIP counter; WIP limit exceeded = gold/red warning label with text; cards keep title, ticket ID, priority letter, labels, deadline.
- **Calendar**: month grid on paper with ink rules; events as cut plates (red = study session, ink = meeting, outline = deadline); day cells keep 44px targets on mobile agenda fallback.
- **Status banners**: full-width ink bar with red/cyan icon plate and text + action; variants Offline ("Offline — 2 captures queued"), Syncing, Sync error with retry, Stale index with rebuild, Conflict ("Newer revision from CLI").
- **Revision conflict**: side-by-side paper plates "This device" vs "Other device/agent", preserve both versions, actions "Keep both" (primary), "Keep this", "Keep other"; never silently overwrite.

- **Mobile bottom bar: pill + single focus circle + floating plate grid**: floating rounded ink pill (14px side / 12px bottom margins, radius 38px, soft ink drop shadow) with 5 equal slots: Today, Inbox (badge), **centre hub/Menu**, Study, Notes (≥44×44px). Normally every item sits flat inside the bar (icon + label), including the centre hub (grid icon + "Menu"). Exactly one item at a time carries the **focus**: its icon lifts into a 46px red circle inside a rounded hump of the bar (72px paper-bordered bump on dark surfaces), while its label stays visible below in gold on ink (`#FFD23F`, 13.71:1); other items stay flat. The bar is a straight rounded bar (radius 28px) — no pill/socket mask. Default focus = active view Today; pressing the centre hub moves the focus to it and opens a floating 3×2 plate grid (Projects, Knowledge, Calendar, Profile, Templates, Workspace); closing returns the focus to the active view; nav clicks move active + focus. **Capture lives in a 44×44 red cut-corner button in the top bar**, not in the bar or hub. `08-mobile-nav-variants.html` keeps earlier hub studies as history.
- **Drawer (side menu)**: left sheet from the ink edge, 84% width (max 340px), paper surface with ink header plate + close button; scrim `rgba(10,10,10,.6)`; lists areas, collections, projects, Study, Calendar, Templates, Settings and the account row; focus trap, Escape/scrim closes and returns focus to the hub; `translateX(-100% → 0)` 280ms; ink text on paper only.
- **Bottom sheet**: paper sheet with cut top corners, 2px ink border and hard shadow; 4px×36px ink grab handle at top; drag-down or close button/Escape dismisses, scrim click cancels; focus moves to the first field and returns to the trigger; primary action at least 48px high; reduced motion shows/hides instantly.
- **Segmented plates**: 1–4 options in a single plate group; inactive = white/paper plates with ink border, active = red plate with white text (no cyan stripe inside it); the active plate morphs (200ms) to the selected option; `role="tablist"`/`role="tab"` with `aria-selected` and arrow-key support. Used on mobile for Today / Upcoming and on desktop for editor modes Source / Split / Preview / Reading.
- **Swipe deck (study)**: stack of 3 flashcards inside the paper sheet; the top card is the only interactive one (`role="group"`, `aria-roledescription="flashcard"`, hint "Drag card or use ← →"); card front = ink plate with question, back = paper plate with answer + source reference; progress plate "7 / 20" and session exit top; rating plates Again/Hard/Good/Easy with mono interval hints always visible below (buttons + keyboard equal to swipe, never gesture-only; aria-live announces the result). Swipe left = Again, right = Good, up = Easy, down = Hard; drag turns ±6°, release flies out with spring (see motion table); the next card scales 0.94 → 1; reduced motion replaces swipe travel with an instant swap while the rating buttons still work.
- **Resizable / collapsible sidebar (desktop)**: expanded 232–256px (default 244px), compact 64–72px icon rail; header toggle button (aria-expanded, "Collapse sidebar"/"Expand sidebar"); a 6px drag handle on the right edge implemented as `role="separator" aria-orientation="vertical" aria-valuenow aria-valuemin="64" aria-valuemax="320" tabindex="0"` (ArrowLeft/Right adjust ±16px, Enter resets to 244px, double-click resets); width persists per user; no transition while dragging, 200ms morph on toggle; compact mode keeps icons + accessible labels + tooltips; content reflows without horizontal page scroll.
- **Note tabs strip (desktop)**: horizontal strip of overlapping tilted plates directly above the content sheet; each tab shows the note title (truncated with title attr), an unsaved dot with screen-reader text, and a close button (≥28px desktop hit area, 44px in mobile sheet); active tab = red plate with white text (no cyan stripe); overflow chevron menu when more than ~5 tabs; the strip scrolls horizontally with buttons, not a hidden drag-only gesture. On the Today view the strip shows already-open note tabs to jump back; Today itself is not a note tab. Keyboard: `[` / `]` cycle tabs, `⌘W` closes the active tab.
- **Skeleton plates**: layout-stable hard-edge silhouettes for note rows, cards, stats and editor lines; container gets `aria-busy="true"` and an sr-only "Loading …" status; opacity pulse only (no shimmer gradients); loaded items enter with scale + fade (stagger 30ms, max 6); never replace the whole screen with a spinner. Remember author `display` rules override `[hidden]` — add `[hidden]{display:none !important}` or a specific `[hidden]` rule.
- **Progression visuals (profile, XP, levels, medals, challenges)**:
  - **LevelBadge**: oversized display numeral (`LV 12`) + rank title in cut serif ("Seeker"), XP bar on ink with paper track + red fill, mono "720 / 1,250 XP · NEXT LEVEL 1,250"; equivalent text label for screen readers ("Level 12, 720 of 1,250 XP"); numerals level (plate tilts ≤3°).
  - **AttributePlate** (skills): five plates styled like Persona 5 social stats — **Knowledge, Recall, Practice, Craft, Consistency** — each with a 5-star rank (filled stars + numeric rank text, e.g. "Rank 3 · ★★★☆☆") and XP progress; gold stars only on ink; rank never color-only.
  - **MedalStamp / AchievementCard**: stamps like "DONE!" but unique per achievement — name, criteria in one line, unlocked date in mono, progress ("3 / 10") for locked ones; unlocked stamps may tilt; locked ones are outlined and calm (no tease animations, no fake urgency). All additive; medals never revoked.
  - **ChallengeCard / QuestPlate**: opt-in daily/weekly challenges with explicit goal ("Clear 30 due cards this week"), progress bar, dismiss button and "Why this?" line; failure has no penalty; no guilt copy; user can hide all challenges.
  - **ActivityLedgerRow**: mono timestamp · source ("Study session · FSRS") · skill chip · "+40 XP" right-aligned; shows all XP awarded, never negative.
  - **LevelUpSplash**: full-screen ink/red celebration overlay with yellow display "LEVEL UP!" skewed over a starburst, before → after level plates, "+ XP" and new medal names; "Continue" button focused first, Enter/Escape/Space dismiss, never blocks navigation for more than one keypress, screen-reader heading "Level up: Level 12 to 13"; under reduced motion the splash fades in without bounce, starburst static.
- **Date & calendar components**: **MonthGrid** on paper with 2px ink rules, weekday header plates, oversized tilted date numerals (ink on paper) and a red plate + star + visible "Today" label for the current day; **WeekTimeline** and **DayAgenda** use mono time columns on one edge; event plates are cut shapes (red = study session, ink = meeting, outline = deadline) with text labels; **MonthTitle** uses display type with a max −2° tilt (ransom-cut letters only at 1–2 words); weekend/selection accents (cyan/red) live on ink, never as body text on paper; **HUDDateStack** shows date / weekday / time / context in three lines (mobile top bar, dashboard corners); **ScheduleGrid** uses an ink grid on paper, white course plates in ink text and mono time labels, with no more than one accent band so scanning stays easy.
- **Floating music toggle**: 48×48px ink plate with cut corner, 2px paper border and hard shadow; music-note glyph + tiny mono "M" keycap; fixed bottom-right on desktop (24px gutter), and on mobile bottom-left 12px above the bar so it never collides with the raised hub or content. `aria-pressed` reflects playing, accessible name "Background music" with state and "M" hint; pressing `M` toggles unless focus is in an input/textarea/contenteditable or a modifier is held; toggle fires a spring pop and a toast "Background music on · M to mute". **Default is off** (browsers block autoplay without a user gesture); the preference persists; Settings → Appearance & audio holds volume, track credits and an off switch. Audio assets must be original or CC0/CC-BY with attribution and must never copy Persona 5 music; artboards may include a short original procedural WebAudio demo labelled as a demo only. Pause when the tab is hidden; no hover SFX by default.

- **See also**: the complete component list lives in `docs/ui/views-and-components.md`; live references are `04-mobile-study-swipe.html`, `05-desktop-notes.html`, `06-motion-states.html`, `07-profile-progress.html`, `08-mobile-nav-variants.html` (historical centre-hub alternatives).

## 9. Responsive and accessibility contract

- **Breakpoints**: desktop ≥1200px (resizable 232–256px rail — collapsed to a 64–72px icon rail — + content + inspector); tablet 768–1199px (collapsible rail, two-pane list/detail, inspector drawer, PDF + notes side by side); mobile <768px (top bar with Capture button, floating pill bottom bar with 5 items — Today, Inbox, centre hub/Menu, Study, Notes — single red focus circle raised slightly in a masked socket, centre hub opens floating plates for Projects/Knowledge/Calendar/Profile/Templates/Workspace; quick-capture bottom sheet; left drawer; segmented plates; inspector as sheet). No horizontal page scroll at 390px.
- **Landmarks & headings**: `header`, `nav` with label, `main`, `aside`, one `h1` per view, ordered headings, skip link.
- **Controls**: real `button`, `a`, `input`, `textarea`, `fieldset/legend`; labeled form controls (visible or `.sr-only` label); `aria-current`, `aria-pressed`, `aria-expanded` used correctly; decorative geometry `aria-hidden="true"`.
- **Keyboard**: all controls reachable; focus visible per token; dialogs/sheets manage focus and Escape.
- **Reduced motion**: all motion wrapped in `@media (prefers-reduced-motion: no-preference)` or disabled under `reduce`.
- **Contrast**: use the token pairings in section 3; never place cyan/gold text on paper.

## 10. Content and IP guardrails

- UI copy is English (product language); the design is inspired by the Persona 5 menus, not a copy.
- Do not use the Persona 5 logo, character art, screenshots or trademark names inside the app UI; "Mementos" is the product name, rendered in our own display type with our own star motif.
- Realistic content: a developer/learner workspace with projects like `pi-review`, `Thesis`, notes about incremental indexing and FSRS, tickets, study cards, a real date (2026-12-28, Monday), real counts.
- No lorem ipsum, no placeholder names like "John Doe".

## 11. Artboard deliverables (design/`mementos-p5`)

1. `01-desktop-today.html` — 1440×900 desktop shell with Today view, rail, top bar, inspector, capture dialog.
2. `02-mobile-today.html` — 390×844 mobile Today with bottom nav and quick-capture sheet.
3. `03-language-atlas.html` — 1440×~2600 reference sheet: palette, type, shapes, components, 16 view miniatures, responsive/a11y rules.
4. `04-mobile-study-swipe.html` — 390×844 study session with swipeable flashcard deck, rating plates, bottom notch bar, spring/swipe motion.
5. `05-desktop-notes.html` — 1440×900 note editor with multiple note tabs, expanded/compact drag-resizable sidebar, Source/Split/Preview/Reading segmented plates, skeleton loading and scale+fade transitions.
6. `06-motion-states.html` — 1440-wide motion & state reference: curated motion set, skeleton loading, sheet/drawer, spring pop, swipe deck, liquid-blob indicator, floating music toggle + original procedural WebAudio demo loop, reduced-motion notes.
7. `07-profile-progress.html` — 1440×900+ Profile/Progression screen: level and XP bar, skill attribute plates, challenges, medals/achievements, activity ledger and P5-style Level Up splash.
8. `design.json` — manifest for the gentle-design canvas.

All artboards: one self-contained HTML file, inline CSS/JS/SVG, system fonts only, no external URLs (http/https links, CDNs, remote images, remote fonts), no build step. Before finishing any artboard check leaf-text contrast (4.5:1 normal / 3:1 large), no horizontal overflow at the target viewport, 44px touch targets on mobile, visible focus states and reduced-motion behavior.

## Typography research note (2026-12-30)

Persona 5 has no single official typeface. Research (Simple But How, Better Studio, indienova UI analysis, P5 UI archive) shows: the "Persona 5" wordmark is custom heavy oblique sans lettering (fans trace it to Futura Std Bold or Arial Bold sheared ~33°); the 2016 PS3/PS4 game text is credited to Fontworks **Slump**; Persona 5 Royal dialogue uses **Optima Nova Black**; menus, dates and labels use **ransom-note collage** — mixed typefaces, tilts, backgrounds, outlines and sizes cut from different print sources (heavy condensed, high-contrast serif italic, rounded "Cooper"-style serif, slab, mono, heavy sans).

Mementos keeps the system-font-only, no-external-URL rule and mirrors that collage with a deliberate stack: `Impact / Haettenschweiler / Arial Narrow Bold` (heavy condensed), `Arial Black / Helvetica Neue` (heavy sans), `Georgia / Times New Roman` italic (high-contrast serif), `Cooper Black / Bookman Old Style` (rounded serif), `Courier New` (slab mono), `Trebuchet MS / Verdana` (rounded sans). Numerals alternate these families, sizes and tilts per cell; even cells sit on tilted paper cut plates with ink numerals, others float as white outlined digits, weekends stay cyan (Sat) / red plate (Sun), today is a red plate with gold star. No P5 fonts, logos or characters are copied.

