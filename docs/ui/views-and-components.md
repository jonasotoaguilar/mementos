---
title: views-and-components
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Mementos — Views & Components Catalog (Persona 5–inspired UI)

**Companion documents:** `docs/ui/persona5-design-language.md` (tokens and rules), `docs/implementation-plan.md` (delivery order)
**Scope:** every web view, overlay, state and component Mementos needs across PRD phases P1–P5, plus the 2026-12-28 progression (PROG-01..08) and optional background-audio additions, translated into the `mementos-p5` visual language.
**Related artboards:** `06-motion-states.html` (curated motion + audio toggle demo), `07-profile-progress.html` (Profile & level-up), `04-mobile-study-swipe.html`, `05-desktop-notes.html`.

## 1. Global navigation and shell patterns

| Breakpoint | Shell |
|---|---|
| Desktop ≥1200px | Ink rail — expanded (232–256px, default 244) or compact icon rail (64–72px), toggled with a labeled button and drag-resizable with a 6px keyboard-accessible separator (208–320px, double-click/Enter resets) · ink top bar (search plate with `⌘K`, red **Capture** button) · paper content sheet · ink right inspector (properties, outline, backlinks, attachments, history as context requires) · note-tabs strip above the content sheet when notes are open (tilted plates, active red, close buttons, overflow menu) · floating 48px music toggle bottom-right (`M`). |
| Tablet 768–1199px | Collapsible rail or icon+label strip; two-pane list/detail; inspector becomes a slide-over drawer; Knowledge shows PDF + notes side by side. |
| Mobile <768px | Ink top bar (wordmark + sync dot + 44px Capture button + date sticker) · single-column paper content · floating rounded ink pill bottom bar (14px side / 12px bottom margins, radius 38px) with 5 equal slots at ≥44×44px: **Today, Inbox (badge), centre hub/Menu, Study, Notes** · all items flat inside a straight rounded bar (radius 28px); exactly one item carries the focus = its icon lifts into a 46px red circle inside a rounded hump of the bar, while its label stays visible below in gold on ink; no vertical lines, no permanent raised hub · default focus Today; pressing centre hub focuses it and opens a **floating 3×2 cut-corner plate grid** (Projects, Knowledge, Calendar, Profile, Templates, Workspace) with scrim; closing returns focus to the active view; nav clicks move active + focus · **Capture** is a 44px red cut-corner button in the top bar opening the quick-capture bottom sheet · segmented plates for Today/Upcoming · floating 48px music toggle bottom-left above the bar (`M`) · secondary navigation and filters inside labeled sheets/drawers. |

**Global overlays**

| Overlay | Trigger | Purpose and P5 treatment |
|---|---|---|
| Quick capture | `C` on desktop, FAB on mobile, share-target on PWA | Paper sheet/dialog, staggered titleless textarea, optional project/tag/template chips, primary red **Capture**, safe secondary **File to Inbox later**. Offline captures queue with a visible pending badge. |
| Command palette | `⌘K` / `Ctrl+K` | Ink scrim + centered paper plate; grouped results (Notes, Projects, Tickets, Flashcards, Actions) with mono shortcut hints; active row = red plate; full keyboard operation, focus trap, Escape returns focus. |
| Global search | `/` or search plate | Same result model as `/search`; filters summarized as removable chips. |
| Confirm dialog | Destructive actions (permanent delete, disconnect integration, revoke token) | Paper sheet, red title plate, starburst `!`, explicit action label (**Delete permanently**), safe action focused, Escape cancels. |
| Bottom sheet | Quick capture, mobile filters, revision conflict | Paper sheet with cut top corners, grab handle, peek/expanded states, drag-down/close/Escape dismissal, scrim, focus moves in and returns to trigger. |
| Drawer | Mobile side menu, tablet inspector | Left/right sheet with scrim, ink edges, focus trap, Escape/close returns focus. |
| Floating music toggle | Persistent ambient music control | 48px ink plate, note glyph + `M` keycap, `aria-pressed`, fixed bottom-right on desktop / bottom-left above the notch bar on mobile; default off, persisted, toast confirmation, spring pop. |
| Toasts & banners | Save state, offline queue, sync result, import/export outcome | Ink bar with red/cyan plate + plain text + optional action; status announced with `role="status"` when it changes. |

**States every view must define:** empty (what belongs here + first action), loading (skeleton in the view's plate silhouette + what is loading), error (what failed, whether data was saved, recovery action), partial/stale (last updated + reason), no-results (query/filters preserved + clear/broaden action), offline (queued count + sync state), permission/scoped-token denial (what is blocked + how to resolve).

**Keyboard map (desktop):** `⌘K` search/palette · `C` quick capture · `G` then `T/I/N/P/K/S/C` go to view · `[`/`]` switch note tabs · `E` focus editor · `M` toggle background music (ignored inside inputs, selects, textareas, contenteditable, or with modifiers) · `Esc` close overlay · `?` shortcuts help. Segmented controls and the study swipe deck respond to arrow keys. Shortcuts are hints, never the only path.

## 2. Views atlas

Each view lists its route, PRD purpose, layout, P5 treatment, main components and the states that matter. All views share the shell from section 1.

### V1 — Today
- **Route:** `/today` · **PRD:** §5, PLAN-02, STUDY-04
- **Purpose:** one agenda for tasks, deadlines, reminders, events and due reviews.
- **Layout:** desktop paper sheet with a tilted **date stamp** header (big month/day, weekday strip), then *Due today* list strips, *Due reviews* plate, *Agenda* timeline, *Projects* stat plates, *Inbox* nudge. Inspector: *Next up* deadlines and *Recent captures*. Mobile keeps date stamp, due tasks, due-reviews slate and capture sheet visible without scrolling past noise.
- **P5 treatment:** oversized date anchor (the "10/16 SUNDAY" reference), one red plate for the start-review action, star checkboxes with gold only on ink, mono times aligned on one edge.
- **States:** empty agenda ("Nothing due today — capture a thought or review 3 cards ahead of schedule"); no reminders; offline queue notice; partial calendar sync ("Google Calendar · stale 42 min · Retry").

### V2 — Inbox
- **Route:** `/inbox` · **PRD:** NOTE-02, PLAN-01
- **Purpose:** triage unprocessed captures without forcing organization at capture time.
- **Layout:** list of capture strips (text excerpt, captured-at in mono, source: web / PWA / CLI / agent) with inline actions: **File to project…**, **Add tag**, **Apply template**, **Promote to ticket** (P2), **Trash**. Bulk selection bar appears as an ink inkbar with red count plate. Inspector shows the selected capture's full text and suggested matches (heuristics only, never auto-filing).
- **P5 treatment:** rows as tilted paper strips with cut corners; selected row becomes a red spear-banner (reference #4) with no stripe inside it; quick preview pane stays level and calm.
- **States:** empty ("Inbox zero — capture anything and sort it later"), selection active, bulk action pending, capture that failed to sync (explicit **Retry** / **Delete local** choices).

### V3 — Notes explorer
- **Route:** `/notes` · **PRD:** NOTE-01/03/04, SEARCH
- **Purpose:** browse the note body of the workspace.
- **Layout:** three zones — collections/favorites/recent tree column, note list column (title, excerpt, tags, project chip, updated-at mono, favorite star), and selected note preview or open editor. Search plate filters the list and shows the query term. Views: all notes, favorites, recent, collections, tags.
- **P5 treatment:** collections as stacked tilted tabs; note rows as paper strips with red left slash on selection; tags as square chips; archive/trash groups dimmed on ink.
- **States:** empty workspace, empty collection, no results for filter, trashed note read-only banner with **Restore**.

### V4 — Note editor & inspector
- **Route:** `/notes/:noteId` · **PRD:** EDIT-01..05, NOTE-04/06
- **Purpose:** write and read Markdown with structured properties and connected context.
- **Layout:** note-tabs strip (open notes, active red plate) · editor header (title input, save state, favorite, archive/trash menu, export) · mode segmented plates **Source / Split / Preview / Reading** · editor surface (level paper, calm) · right inspector with tabs **Properties · Outline · Backlinks · Attachments · History** · status line (word count, revision id short, updated-at).
- **Editor behavior:** CodeMirror 6 with GFM tables, checklists, fenced code + highlighting, `[[` internal-link autocomplete, slash menu, KaTeX, Mermaid, callouts, section folding. Split is source/preview; reading hides editing chrome. Autosave drafts announce state ("Saving… / Saved 14:05"); stale `expectedRevision` opens the conflict flow.
- **P5 treatment:** chrome (tabs, mode plates, title plate) carries the skew and red accent; the editing/reading canvas is strictly level, max readable width, ink on paper, red-deep used for links/warnings (not signal red body text).
- **States:** new unsaved draft, saving, saved, offline local draft ("Saved on this device — will sync"), revision conflict, attachment-only note, deleted/trashed read-only.

### V5 — Revision history & conflict resolver
- **Route:** `/notes/:noteId/history`, modal from inspector · **PRD:** NOTE-04, EDIT-05, §10
- **Purpose:** inspect revisions, restore a previous version without losing later history, and resolve concurrent edits safely.
- **Layout:** revision timeline (mono timestamp, actor human/agent/CLI, size delta) + diff plate (side-by-side on desktop, stacked on mobile) + **Restore this revision**. Conflict dialog shows **This device** vs **Other device / agent** versions, preserved; actions **Keep both** (creates a copy, default safe action), **Keep this**, **Keep other**; nothing overwritten until the user chooses.
- **P5 treatment:** timeline as tilted stamps, diff lines on calm paper with ink additions and red-deep deletions (with `+`/`−` prefixes, not color alone); conflict dialog uses starburst and hazard edge only on destructive choices.

### V6 — Projects overview & tabs
- **Route:** `/projects`, `/projects/:projectId/:tab(overview|notes|issues|roadmap|activity|settings)` · **PRD:** PROJ-01..04
- **Purpose:** run development projects next to their notes and tickets.
- **Layout:** project list with stat plates (active tickets, WIP, next deadline); project header with name, repo link, sync badge, primary **New ticket**. Tabs: **Overview** (goals, recent activity, next milestones), **Notes** (project-scoped notes), **Issues** (list + Kanban board: Backlog → Ready → In Progress → Review → Done, configurable; **Blocked** is an independent flag), **Roadmap** (optional milestones/cycles later), **Activity** (human/agent audit trail), **Settings** (statuses, WIP limits, labels, GitHub link).
- **P5 treatment:** Kanban columns as ink slabs on paper; column headers use display type + mono WIP counter; cards are cut-corner paper plates with priority letter, labels, deadline, blocked hazard chip. WIP exceeded = explicit text warning, not only color. Drag handle + keyboard move menu (dnd-kit) on cards.
- **States:** no projects ("Create your first project"), empty board column, WIP limit reached, sync error banner with **Retry sync**, read-only for scoped agent token viewers.

### V7 — Ticket detail
- **Route:** `/projects/:projectId/issues/:ticketId` · **PRD:** PROJ-02, GH-03/04/05
- **Purpose:** work a promoted note as a ticket without duplicating its body.
- **Layout:** header (ticket ID mono, status plate, priority letter, **Blocked** flag, labels, assignee optional), main Markdown body from the linked note (link back to source note and revision history), side inspector: project, deadline, relationships (blocks/blocks by/relates to), external link (GitHub issue number + last sync + owner), **Publish to GitHub** flow.
- **Publish flow:** preview rendered body → duplicate search → secret/private-path warnings → explicit checkbox of public content → **Publish selected** (unless dry run). Private note content is never included unless selected.
- **P5 treatment:** ticket header as a red/ink cut plate; priority shown as oversized letter + text label; publication warnings use hazard stripes + plain wording.

### V8 — Knowledge
- **Route:** `/knowledge`, `/knowledge/notebooks/:notebookId`, `/knowledge/books/:bookId` · **PRD:** KNOW-01/02, STUDY-01
- **Purpose:** connected reference material: notebooks, books, chapters, concepts, references, exercises, PDFs and notes.
- **Layout:** hierarchy tree (notebook → book → chapter → concept/reference/exercise); content pane with linked notes and source references; PDF split view: PDF.js viewer left, note editor right (tablet/desktop), toggle to stacked on mobile. Extracted text is searchable; page references appear as chips (**p. 142**).
- **P5 treatment:** notebook covers as tilted plates with display titles; PDF page frame on ink; note pane calm paper; page chips mono. Cornell note layout uses cue column / notes column / summary band on paper, with cue answers hidden by default in recall mode.
- **States:** no extractable PDF text ("Scanned PDF — text extraction unavailable"), missing PDF file, loading page skeleton, page reference that no longer matches after re-upload.

### V9 — Study dashboard
- **Route:** `/study` · **PRD:** STUDY-01..06
- **Purpose:** launch active-recall sessions and see progress by topic/notebook.
- **Layout:** **Due now** stat plate (count + **Start review**), session launchers (Review, Quiz, Free recall, Practice, Focus, Mixed, Exam simulation), notebooks/decks list with due counts and last-review mono timestamps, progress plates (retention/accuracy by topic — never "time spent = mastery"), card manager with draft/approved filter (agent-generated cards stay drafts).
- **P5 treatment:** due count as oversized numeral (reference #3 rank numeral); session launchers as tilted plates; cards in draft show a visible **DRAFT** stamp.

### V10 — Study session
- **Route:** `/study/session/:sessionId` · **PRD:** STUDY-03/04/05
- **Purpose:** distraction-free recall work.
- **Layout:** full-focus session shell (minimal nav, exit control), top progress plate (`7 / 20`, session type), central flashcard/dialog: question on ink/paper front, reveal on **Space** / tap, answer on paper with source reference (**FSRS scheduler · ch. 3 · p. 142**), rating bar after reveal: **Again / Hard / Good / Easy** with mono interval hints (e.g., `1d`, `3d`, `7d`, `14d`). Quiz mode: option plates A–D; free recall: textarea; practice: stepwise worked example; exam simulation: timer + no feedback until submit.
- **P5 treatment:** card plate with cut corners and hard shadow, rating buttons as P5 command plates colored by action (destructive-ish Again = red-deep, Hard = outline, Good = red, Easy = gold on ink), big progress numerals. Calm, not animated for its own sake; motion only for card reveal.
- **States:** session complete summary (starburst, counts, **Back to Study**), paused/abandoned confirmation, offline session (queue reviews locally until reconnect), expired/edited card source note note.

### V11 — Calendar
- **Route:** `/calendar` · **PRD:** PLAN-01..03, CAL-01..03
- **Purpose:** plan events, deadlines, recurring activities and study sessions; link meeting notes.
- **Layout:** view switch **Month / Week / Day**; month grid on paper, week columns, day agenda list; event editor sheet (title, date/time, recurrence, linked note, calendar source); sync status bar (**Google Calendar · Synced 2 min ago**, last error, **Refresh**, **Retry**); meeting note shortcut on events (**Create meeting note** / link existing).
- **P5 treatment:** event plates as cut shapes (red = study session, ink = meeting, outline = deadline, gold flag = today); current day marked with star + text label; hazard edge for sync errors.
- **States:** no events (agenda fallback with quick add), expired calendar token banner (**Reconnect**), partial sync (which calendars are stale), recurring edit scope choice (this event / this and following).

### V12 — Search
- **Route:** `/search` (+ `⌘K` overlay) · **PRD:** SEARCH-01..04
- **Purpose:** ranked global retrieval across notes, Markdown, headings, tags, properties, code and attachment text.
- **Layout:** large search plate; removable filter chips (project, collection, template/type, tag, lifecycle state); ranked results with title, type/status plate, excerpt with marked terms, section identifier and note link, mono timestamps; stable pagination (**Load more** with cursor); actions per result (**Open**, **Open section**, related expansion); empty-query landing with recent searches; index state line (**Index updated 14:02 · Rebuild index**).
- **P5 treatment:** results as paper strips with red slash on keyboard-focused row; search field with cyan focus ring; query terms highlighted with gold underline on paper (with bold text too, never color alone).
- **States:** no results (preserve query, offer **Clear filters** / broaden), index rebuilding (progress + partial results warning), permission-scoped tokens see only allowed results, query error.

### V13 — Archive & Trash
- **Route:** `/archive`, `/trash` · **PRD:** NOTE-01
- **Purpose:** reversible safety net for inactive and deleted content.
- **Layout:** two tabs as tilted plates (**Archive** / **Trash**); rows with title, type plate, archived/deleted-at in mono, actor (you / agent); actions **Restore** and, in Trash, **Delete permanently** (opens explicit confirm: "Delete permanently? This cannot be undone.").
- **P5 treatment:** dimmed ink list, ghost `DONE!`-style stamp for archived items, hazard stripes on the permanent-delete plate.
- **States:** empty trash, bulk restore, permanent delete confirmation with focus on **Cancel** by default, agent-created items flagged with actor label.

### V14 — Templates
- **Route:** `/templates`, `/templates/:templateId` · **PRD:** §6.3
- **Purpose:** browse built-in templates, create/edit templates, define typed fields, actions, capabilities and validation.
- **Layout:** category filter plates (General, Personal, Projects, Technical, Research, Study, Meetings, Documentation); template card grid (title, category, required field count, capability icons + labels); editor with initial Markdown, field builder (name, type, required), default tags, actions, capabilities, validation preview; **Import / Export** JSON/YAML.
- **P5 treatment:** template cards as tilted paper folders with red category strip; field rows aligned level for editing; capability badges use shape + label.
- **States:** invalid template validation (field-level errors with `!` prefix), import conflict (keep both / replace), no custom templates yet, unsupported imported field flagged explicitly.

### V15 — Settings
- **Route:** `/settings/:section` · **PRD:** §6, §8, §10
- **Purpose:** workspace control and trust surfaces.
- **Sections:** **Workspace** (name, timezone, defaults) · **Account & security** (password/passkey, sessions) · **Agent tokens** (create with scopes read/write/publish, show once, last used, revoke) · **Integrations** (GitHub, Google Calendar, last sync, retry, disconnect) · **Backups & export** (last backup, run backup, restore drill docs, full workspace export) · **Templates** · **Appearance & accessibility** (theme: Persona 5 default; density; reduced motion; font size) · **Offline & cache** (cache policy, clear local data) · **Search index** (status, rebuild).
- **P5 treatment:** section rail as tilted plates; forms level and calm; dangerous actions isolated on paper plates with clear labels; token creation shows the secret once in a gold-bordered plate with copy button.
- **States:** unsaved changes guard, copy-token confirmation, revoke confirmation, backup running/success/failure with error detail, integration sync error with retry state.

### V16 — Sign in
- **Route:** `/login` · **PRD:** §10
- **Purpose:** application authentication in addition to network access.
- **Layout:** centered composition on ink with a large paper plate and red slash; Mementos wordmark, email/username + password (or passkey button), **Sign in**, error plate, "Private workspace · loopback + Tailscale only" note.
- **P5 treatment:** dramatic but sparse: one oversized anchor (wordmark), tilted sign-in plate, star burst, halftone corner; form fields completely level and accessible.
- **States:** empty, submitting, invalid credentials (explicit message, not color only), rate-limited with wait time, session expired banner on return.

### V17 — Sync, offline & revision conflicts
- **Routes:** global drawer from top-bar sync status; `/settings/sync` detail · **PRD:** §10, EDIT-05
- **Purpose:** make offline capture and integration sync trustworthy and visible.
- **Layout:** status plate (Online / Offline · 2 queued / Syncing / Error), outbox list (local draft, captured-at, status, **Retry** / **Discard**), integration rows (last successful sync, error, next retry in mono), conflict entries linking to V5.
- **P5 treatment:** ink status bar with cyan/red plates; queued items as paper strips; errors always carry plain-language text + recovery.
- **States:** offline, reconnecting, partial sync, expired token (full resync notice), conflict pending, retry backoff countdown.

### V18 — Interactive cells (P5, deferred)
- **Where:** inside Note editor, below a fenced code block. Ordinary code blocks stay inert; an explicit **Enable execution** plate appears only when the workspace enables cells. Running shows inline output on paper with mono log, **Cancel**, bounded time/resource notice, and a visible "isolated from workspace data" badge. No shell, compiled Rust or server-side arbitrary programs.

### V19 — Profile & progress
- **Route:** `/profile` · **PRD:** PROG-01..08, §6.8
- **Purpose:** show effort feedback — overall level, XP progress, skill attributes, opt-in challenges, medals and the XP activity ledger — without turning learning into a currency or a mastery claim.
- **Layout:** desktop paper sheet: profile header (name, rank title, oversized level numeral, XP bar with `720 / 1,250 XP · NEXT LEVEL 1,250`, non-punitive consistency line); five AttributePlates (Knowledge, Recall, Practice, Craft, Consistency) with 5-star rank + numeric rank + skill XP; opt-in weekly ChallengeCards (progress bar, dismiss, "Why this?", hide-all control); MedalStamp grid (unlocked with mono date, locked with honest progress); ActivityLedgerRows (mono timestamp, source, skill chip, +XP, including the `Again · 0 XP` line). Right ink inspector: level-curve plate, this-week summary, "How XP works", "Turn progression off" link, local-only privacy note. Mobile uses notch bar with More/Profile inside drawer.
- **Level-up moment:** `LevelUpSplash` overlay — ink/red field, yellow display "LEVEL UP!" skewed over a starburst, `LV 12 → LV 13` plates, XP and new-medal lines, focused **Continue** button, Enter/Escape dismiss, returns focus; sr-only heading "Level up: Level 12 to 13"; reduced motion fades only. Never blocks navigation for more than one keypress.
- **P5 treatment:** oversized level numeral as the one anchor (reference rank numerals "7"/"Lv 16"), skill plates like social stats, stamps like `DONE!`, yellow celebration reserved only for level-up moments; ledger stays level and mono-aligned.
- **States:** empty new profile (Level 1, "First review unlocks Recall XP"), progression disabled (profile shows a calm notice + re-enable link, no XP UI), level-up pending/seen, challenge dismissed/opted-in, locked vs unlocked medals, offline queued XP note.

## 3. Component inventory

### A. Foundations (`packages/ui` tokens)
| Token group | Components / values |
|---|---|
| Color roles | `--ink`, `--paper`, `--white`, `--red`, `--red-deep`, `--cyan`, `--gold`, `--meta-on-paper`, `--meta-on-ink` with the contrast pairings from the design language |
| Typography | Display stack, ransom-cut serif stack, body stack, mono stack, type scale, uppercase labels, long-form measure (60–75ch) |
| Shape | Skew utilities (−1.5°…−8°), cut-corner clip paths, 2px borders, hard offset shadows, halftone texture, starburst SVG, diagonal guide line, hazard stripes |
| Motion | 120/200/320ms tokens, easing curve, reduced-motion media rule |
| Focus & elevation | Cyan ring + ink halo; paper plate on ink; ink plate on paper |

### B. Layout & navigation
| Component | Purpose | P5 treatment / notes |
|---|---|---|
| AppShell | Desktop/tablet/mobile frame | Ink rail + top bar; paper sheet; inspector; bottom nav on mobile; skip link |
| Rail / NavItem | Primary and collection navigation | Skewed red active plate, white display label, no stripe/notch inside it, `aria-current="page"`, count in mono |
| TopBar | Global context | Search plate (`⌘K`), Capture button, sync status dot + label |
| NoteTabs | Open note switching | Overlapping tilted plates, active red, close button 44px touch target on mobile |
| Tabs / SegmentedPlates | Mode and inspector switching | Overlapping outline plates, active red; arrow-key support |
| Breadcrumb / PageHeader | Location and title | Page title as display plate + optional ransom-cut accent word (max 1–2) |
| Inspector | Properties, outline, backlinks, attachments, history | Ink panel with paper text; sections collapsible; drawer on tablet/mobile |
| Sheet / Drawer / Dialog | Overlays | Paper sheet, cut corners, focus trap, Escape, focus return |
| EmptyState / Skeleton / ErrorState | View states | One anchor (starburst or display numeral), plain explanation, single primary action |

### C. Content & data display
| Component | Purpose | P5 treatment / notes |
|---|---|---|
| ListStrip / NoteRow / TaskStrip | Scannable rows | Paper strip, cut corner, red left slash on selected/focused; star checkbox for tasks |
| Card (variants: KanbanCard, TemplateCard, TicketCard, StatPlate, EventPlate) | Grouped standalone items | 2px border, hard shadow, tilt ≤2° on containers, level text inside |
| Flashcard | Study question/answer | Ink front / paper answer plate, source reference in mono, reveal with Space/tap |
| Badge / Stamp | Status, priority, due, draft, done | Text label + shape: status plates, ghost `DONE!`, hazard Blocked chip, rank letter with label, `DRAFT` stamp |
| TagChip / ProjectChip | Lightweight grouping metadata | Square-ish chips with 2px border; removable with labeled × |
| ProgressBar / StatNumeral | Due counts, WIP, session progress | Oversized display numeral on ink; red bar with paper track and textual value |
| DateStamp | Date anchor | Tilted paper plate with month/day + weekday strip; compact mobile variant; accessible full date |
| Avatar / ActorTag | Human vs agent origin | Initial plate; actor kind shown as text ("agent · CLI") |
| CalendarGrid / MonthView / WeekView / AgendaList | Planning views | Ink rules on paper, cut event plates, star-marked today with text label |
| PDFPane | Reference reading | Ink frame, page controls, page-reference chips |

### D. Forms & inputs
| Component | Purpose | Notes |
|---|---|---|
| Button (primary, secondary, ghost, destructive, icon, FAB) | Actions | Primary red plate with white display label; destructive has hazard edge + explicit verb; icon buttons carry accessible names; 44px targets on touch |
| Input / Textarea / Select / Combobox | Data entry | Calm paper fields, level; label above, hint + error below; error text with `!` prefix |
| SearchField | Query entry | Labeled, `⌘K` / `/` hint plate; clear button has accessible name |
| Checkbox / StarCheckbox / Radio / Switch | Binary/choice controls | Custom plate visuals backed by native inputs; checked state has glyph + text, not color only |
| TagInput / ChipSelect | Tags and filters | Chips with remove buttons; keyboard entry |
| DatePicker / TimePicker | Scheduling | Level popover calendar plate; manual text entry allowed |
| FileDropzone / AttachmentItem | Upload and attachments | Upload limits stated in plain text; progress + error states; file type/size visible |
| FormField / FieldError | Consistent labeling | Associates label, hint, error with `aria-describedby` |
| ConfirmDialog form | Irreversible action confirmation | Explicit action verb, safe default focused, cancel always available |

### E. Editor & Markdown
| Component | Purpose | Notes |
|---|---|---|
| EditorShell | Editor frame | Tabs, mode plates, calm paper canvas, inspector |
| ModeTabs | Source / Split / Preview / Reading | Segmented plates; persisted per user preference |
| EditorSurface | CodeMirror 6 | GFM, checklists, code highlight, `[[` autocomplete, slash menu; mobile prototype before final UX |
| EditorToolbar | Formatting shortcuts | Buttons with labels/tooltips; keyboard shortcuts shown |
| MarkdownRenderer | Sanitized preview/reading | Tables, checklists, code + copy, callouts, KaTeX, Mermaid, internal links, heading anchors; sanitized |
| Outline | Heading navigation | Paper list in inspector; active heading marked |
| BacklinkList | Incoming links | Grouped by source note; context excerpt |
| AttachmentList | Note attachments | Filenames preserved, preview, remove (confirm if destructive) |
| RevisionTimeline / DiffView | History and restore | Actor + timestamp mono; +/− prefixes and ink/red-deep diff on paper |
| AutosaveStatus / ConflictDialog | Save feedback | Explicit state text; conflict preserves both versions |

### F. Domain widgets
| Component | Purpose | Notes |
|---|---|---|
| QuickCapture | Titleless capture | Desktop dialog / mobile sheet / share-target; project, tag, template chips; idempotent offline queue |
| KanbanBoard / KanbanColumn / KanbanCard | Ticket workflow | Status columns, WIP count + warning text, Blocked independent chip, drag + keyboard move |
| TicketFields | Structured ticket metadata | Status, priority, labels, deadline, relationships, external sync badge |
| PublishPreview | GitHub publication safety | Rendered preview, duplicate candidates, secret/private-path warnings, explicit selection checkboxes, dry-run |
| CornellNote | Study note structure | Cues / notes / summary columns; hide cues in recall |
| Flashcard / RatingBar / SessionProgress | Review sessions | Again/Hard/Good/Easy with interval hints; progress plate |
| QuizOptions / Timer | Quiz and exam modes | Option plates with letter; timer visible + announced at thresholds |
| EventEditor / CalendarSyncBanner | Planning | Recurrence scope, linked meeting note, sync state + retry |
| ConflictResolver | Concurrent edit safety | Keep both (safe default), keep this, keep other; never silent overwrite |
| AgentTokenCard | Scoped tokens | Scopes shown as text, last used, revoke confirmation, secret shown once |
| BackupStatus / IndexStatus | Workspace health | Last run, result, next step; rebuild index action |

### G. Feedback & overlays
| Component | Purpose | Notes |
|---|---|---|
| CommandPalette / SearchOverlay | Keyboard-first navigation and search | Focus trap, grouped results, shortcut hints, Escape returns focus |
| Toast / StatusBanner | Transient feedback and persistent state | `role="status"` for changes; offline/sync/stale variants include recovery action |
| Tooltip / Popover | Short explanations | Never the only source of essential info; hoverable and focusable |
| OfflineBadge / SyncDot | Always-visible connectivity | Label + shape ("Offline · 2 queued"), not color alone |
| ConfirmDialog | Destructive confirmation | Explicit verb label, hazard edge on the destructive button, cancel default |

### H. Motion, media & progression additions (2026-12-28)
| Component | Purpose | P5 treatment / notes |
|---|---|---|
| Bottom bar + focus circle + hub plates | Mobile primary navigation + section hub | Floating ink pill bar, 5 slots (Today, Inbox, centre hub/Menu, Study, Notes) at ≥44px; flat items normally, exactly one focus = 52px red circle raised ~12px in a masked socket with 8px margin; centre hub opens floating 3×2 plates (Projects, Knowledge, Calendar, Profile, Templates, Workspace); Capture lives in the 44px top-bar button; `08-mobile-nav-variants.html` keeps earlier hub studies as history. |
| Swipe deck | Study flashcards | 3-card stack on paper, top card ink front / paper answer with source ref, drag ±6° + spring fly-out, rating plates Again/Hard/Good/Easy always clickable, keyboard arrows, aria-live result, reduced-motion instant swap |
| Segmented plates | Mobile Today/Upcoming, desktop editor modes | Cut plates, active red plate with white text (no cyan stripe), plate morph 200ms, tablist/tab semantics + arrow keys |
| Resizable collapsible sidebar | Desktop navigation | Expanded 244 default (208–320 drag range) ↔ 72 compact rail; 6px separator with ARIA values, arrow keys and double-click reset; labels/aria kept in compact mode |
| Note tabs strip | Multiple open notes | Tilted overlapping plates, active red, unsaved dot with text, close button with accessible name, overflow menu, `[`/`]` cycling, `⌘W` close |
| Skeleton plates | Loading states | Layout-stable hard-edge silhouettes, 1.4s opacity pulse, `aria-busy` + sr-only status, scale+fade content arrival, reduced-motion static |
| LevelBadge / XPBar | Profile level progress | Oversized display level + rank title, paper track / red fill, mono numeric threshold, progressbar semantics/text equivalent |
| AttributePlate | Five skill ranks | Star rank + numeric rank text + XP bar; stars never the only signal; gold on ink only |
| MedalStamp | Achievements | Unique stamp per medal; unlocked date + locked progress; additive/never revoked; no teasing animation |
| ChallengeCard | Opt-in goals | Explicit goal/progress, dismiss, "Why this?", hide-all; no penalty/guilt copy |
| ActivityLedgerRow | XP history | Mono timestamp · source · skill chip · +XP right-aligned; includes 0-XP negative examples |
| LevelUpSplash | Level-up celebration | Ink/red overlay, yellow "LEVEL UP!", starburst, before→after levels, Continue focused, Escape/Enter dismiss, reduced motion fade, sr heading |
| Floating music toggle | Optional ambient audio | 48px cut-corner plate, note + `M` keycap, `aria-pressed`, default off, gesture-only start, hidden-tab pause, credits in Settings, spring pop |
| Date/calendar widgets | Dates, agenda, month/week/day, timetables | MonthGrid with oversized tilted numerals + red Today plate & "Today" label; event plates by kind with labels; HUDDateStack date/weekday/time/context; ScheduleGrid ink grid + mono time column; cyan/gold only on ink |

## 4. Accessibility and responsive rules for every view

- Landmarks (`header`, `nav`, `main`, `aside`), one `h1` per view, ordered headings, skip link, logical DOM order matching visual order.
- All controls are native/semantic elements with accessible names; icon-only buttons use `aria-label`; status changes announced in context without repeated noise.
- Focus is always visible (cyan ring + ink halo) and distinct from selection; overlays trap focus and return it to the trigger; Escape closes predictably.
- Body text meets 4.5:1 contrast using token pairings only; cyan/gold are never text on paper; red text on paper uses `--red-deep`; status uses text label + shape as well as color.
- Touch targets ≥44×44px on mobile; no hover-only actions; no horizontal page scroll at 390px; long titles/labels wrap at 200% zoom without clipping.
- `prefers-reduced-motion` removes travel/stagger while keeping state changes visible; cards/sheets never animate for decoration alone.
- Empty, loading, error, partial/stale, no-results and offline states are designed for every view; failures say whether data was saved and how to recover.
- Study swipe cards are never gesture-only: the four rating buttons and arrow keys perform the same actions, and results are announced via `aria-live`.
- Curated motion set (plate morph, sheet slide, scale+fade, spring pop, card swipe, limited liquid-blob indicator, skeleton pulse, layout morph) is the only motion; `prefers-reduced-motion` removes travel/rotation/stagger/pulse while states remain visible.
- Background music is opt-in only (default off, starts on a user gesture), the floating toggle and `M` shortcut expose state via `aria-pressed` + visible status text, and `M` is ignored while typing or with modifiers. Production bundles original or CC0/CC-BY tracks with credits.
- Progression controls: XP bars use progressbar semantics/text, medals/stars pair with numeric labels, level-up overlay is skippable with focus management, challenges have no penalty and can be hidden, progression can be disabled in Settings.
