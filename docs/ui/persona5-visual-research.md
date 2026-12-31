---
title: persona5-visual-research
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Persona 5–inspired visual research — menus, backgrounds, asset kits

Scope: original Mementos visual assets, not copies. We reuse *principles* (flat spot colour, tilt, cut-paper collage, ransom lettering, halftone print texture, diagonal wipes) and never Atlus characters, logos, official lettering or ripped textures.

Sources digested (via web research, 2026-12-31):
- Persona Central — panel concept & UI development interview: main colour decided first, logo/key font second, sub-colours suppressed; readability rescued by line/angle/contrast. https://personacentral.com/persona-5-panel-concept-development-ui/
- Mechanics of Magic — visual design of games: Persona 5: stacked tilted word-blocks rather than panels, proximity grouping, selected item inflates & recolours, pose-reactive menus, controller-colour chips. https://mechanicsofmagic.com/2022/04/23/visual-design-of-games-persona-5/
- Siliconera — design secrets: "white side = information side"; red/black carries attitude, paper-white carries data. https://www.siliconera.com/atlus-reveals-design-secrets-behind-persona-5s-distinctive-ui/
- Famitsu — bespoke per-screen layouts with character silhouette behind the list. https://www.famitsu.com/news/201711/13145540.html
- Cook & Becker — bombastic art direction: mundane school life vs fantastical, flat fills, red/black/white. https://cookandbecker.com/en/article/137/persona-5-s-bombastic-art-direction.html
- Design by Curio — Phantom Thieves UI: torn-paper sawtooth panels, ransom cutout lettering, hard offset shadows, no gradients/glows. https://designbycurio.com/learn/persona-5-phantom-thieves-ui-2016
- Stylogeny — Persona UI style analysis: measured colour distribution, all-caps tight display, rotated labels, grotesque body. https://stylogeny.com/styles/persona-ui/
- Game Design Map — Royal art & UI: tilted planes, slash diagonals, numbers subsidiary to verdict words. https://gamedesignmap.com/en/art/persona-5-royal/
- Live to Design — Royal UI notes: B/W choice ambiguity failure mode → add a functional selected-state accent (slash underline / starburst tick); concentric arcs. https://www.live-to-design.com/2024/10/persona5-royal-.html
- PC Gamer — Hashino on iterative legibility passes: body text near-level, tilt headings only. https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design/
- Asset-kit packaging references: Kenney UI Pack https://kenney-assets.itch.io/ui-pack · PS1 JRPG UI Kit https://psxking.itch.io/ps1-jrpg-ui-kit · Bubbly UI Pack (SVG+PNG 1×/2×, slices.json) https://wallasace.itch.io/bubbly-ui-pack · Casual Mobile UI Kit (nine_slice.json) https://brightknot.itch.io/casual-mobile-ui-kit · Monochrome Halftone UI Kit https://cocotaslab.itch.io/monochrome-halftone-ui · Dopagaki manga-panel system https://dopagaki.design/themes/super-heroics/

## 1. Menu systems (what to borrow)

- **Command menus are stacked tilted word-blocks, not boxes**: oversized labels overlap on ink; grouping comes from proximity and scale; quiet mono meta text (LV, XP, count) sits right next to its big word.
- **Selected item inflates and recolours**: one functional accent (cyan or gold) flashes on the selected label; everything else disciplined. Avoid pure black/white-only selection ambiguity — always add a shape accent (slash underline, starburst tick, raised plate).
- **White side = data side**: readable content lives on paper/white plates; red/ink carry chrome and attitude.
- **Per-page dress**: each screen gets its own backdrop and silhouette language rather than one wallpaper tiled everywhere; decoration stays on edges/corners, content zone calm.
- **Legibility first**: body/UI copy near-level, heavy ransom deformation reserved for short headings, numbers and verdict stickers.

## 2. Background repertoire (map to Mementos pages)

| Page / menu | Motif | Source principle |
|---|---|---|
| Today | Empty subway platform receding in one-point perspective, charcoal/ink, red safety line, ceiling light panels, halftone shadows | Station walkway perspective, commuting atmosphere; generated original |
| Inbox | Torn-paper strips & envelope shards, one red seal burst, halftone shade, diagonal collage | Torn-paper comic-panel splits, cut-paper collage |
| Notes | Dark desk with open cream notebook, ruled pages, red margin, torn corner, ink blot | Mundane daily-life + paper side |
| Projects | Hazard-striped red/ink diagonal bands, blueprint grid, angular beams, star-pattern corner | Tilted planes, slash diagonals, starburst tile |
| Study | Classroom at night: desk silhouettes against tall windows, crimson outside glow | Classroom/daily-life half of the game |
| Calendar | Night city skyline of angular slabs with red & white window dots under crimson sky | City skyline with red window-dots |
| Profile | Massive red/black star-pattern burst + concentric ring arcs + torn ribbon | Starburst/ring arcs, calm face on white plate |
| Workspace | Empty train interior: benches, handrails, window light bands, red wall stripe, ad-card row | Train interior tile |
| Capture | Explosive red zap shards over ink halftone field with torn white edges & a gold spark | Zap shards, impact moments |
| Title / onboarding | Crimson/ink/cream diagonal cut-paper slabs, angular shards, one gold spark | Tilted planes / slash diagonals |

## 3. Typography & sticker text

- Ransom/cutout display: each glyph mixes condensed faces, sizes and slight rotations; use a sticker tile per letter or per word. Never for long copy.
- Heavy condensed sans for menus (Impact stack); grotesque system sans for data; mono for meta (LV, XP, counts).
- Outline + **hard offset shadow** system instead of glows: duplicate offset layer (paper/red/ink). Implement in SVG with `paint-order:stroke` plus offset copy; in CSS with `text-shadow` at integer offsets.
- Numbers as protagonists: huge calendar/day numerals on tilted white/ink/cyan/red tiles; static labels small and tucked beside.
- Sticker phrases for our own vocabulary: TAKE YOUR TIME, CAPTURE, INBOX, NOTES, PROJECTS, STUDY, CALENDAR, PROFILE, WORKSPACE, SAVED, LV UP, EASY/GOOD/HARD/AGAIN, XP +12, STREAK.

## 4. Iconography & asset-sheet motifs

- Angular speech-bubble frames carry theme; generic white glyphs inside: `!`, `?`, note, heart, star, drop, dots, zzz, sparkle, check.
- Lightning/zap shards in three sizes for CTAs, save toasts, weak points.
- 4-point gold spark and multi-point starburst reserved for rewards/selection.
- Flat print furniture: halftone dot tile (3 densities), star-maze pattern tile, chevron stripes, torn paper edge strips, cut-corner panel with red border, ticket stub, date stamp frame, status ribbon, skewed arrows, cross mark.
- Punchy pictograms: 2.4px stroke on 24 grid, angular caps, currentColor, legible at 24px and 48px.

## 5. Palette & texture rules (from our tokens, validated by research)

- Distribution in P5: red ≈ white + black in weight; sub-colours suppressed. Mementos tokens: ink `#0a0a0a`, paper `#f5f1e8`, white `#ffffff`, red `#e60012`, red-deep `#b00010`, cyan `#35ddf0`, gold `#ffd23f`, meta-on-paper `#5a5752`, meta-on-ink `#b8b4ab`.
- Cyan is a *state* colour only (focus ring, selection flash, special dates) — never decoration or body text on paper.
- Gold is a Mementos reward accent (XP, sparks, badges, days) used sparingly; treat as ours, not as P5 practice.
- No gradients/glows on assets: flat fills, halftone dots, hard offset shadows, torn edges.
- Contrast rules: ink on paper 17.56:1; white on red 4.80:1; red-deep on paper 6.53:1; gold on ink 13.71:1.

## 6. Asset-kit packaging lessons

- Ship transparent SVG masters for shapes/patterns/icons + PNG for raster art (backgrounds, raster icon hero), with a `manifest.json` mapping category → files → usage/pages.
- Document 9-slice insets for plates/buttons, and button states (default / hover / pressed / disabled / focus-visible).
- Provide scale variants for raster art (1×/2× or width presets) and keep generation prompts under `art/prompts/`.
- Keep references subject to our IP guardrails: no Atlus assets or lookalike fonts; ransom faces are system fonts (Impact, Arial Black, Georgia, Courier New) so they stay free.

## 7. Reference-image notes (user-supplied, 17 images)

- P5 calendar wallpaper: skyline / clouds / ransom day numerals on tilted plates, alternate cyan/red days, one hard-shadowed focus day.
- Red star-pattern collage: dense red/black maze star tiles as full-bleed texture; torn-paper seams splitting panels.
- Night city skyline: ink/grey angular buildings with tiny white windows + red dot lights; crimson sky variant.
- Torn-paper slit panel: white jagged paper opening over ink/red comic art; use as overlay frame for inside/eye anime detail (ours: abstract imagery only).
- Cut-corner black star-pattern panel with red border: reusable panel shape.
- Red angular zap shards: three jagged lightning shapes with ink offset shadow.
- Angular speech-bubble icon frames: black notched bubbles with white glyphs (bang, question, note, heart, drop, star, dots, zzz, sparkle) and coloured copies for active states.
- P5 menu/critical/login screens: overlapping tilted random-case words, tiny button-key chips with icons, crimson field with white plates, character silhouettes — borrow composition, never art.
- Mobile mockup sheets: phone frames filled with black/red screens, torn white top edges, concentric circle hero, halftone fields, ransom card text, bottom nav bar. Reinforces our full-width straight-bar mobile nav with floating red focus circle.

Uncertainties: exact official hex values are unpublished (measured/practice values only); gold is not attested in P5 UI — it is a Mementos invention; itch.io pages returned HTTP 500 on direct fetch, so packaging notes rely on search-result passages.
