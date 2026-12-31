# Mementos — Product Requirements Document

**Status:** Draft · **Version:** 0.2 · **Product:** Mementos · **CLI:** `mementos`

## 1. Product vision

Mementos is a private, self-hosted, Markdown-first, agent-native personal workspace for software development, knowledge management, active learning, and everyday organization. It connects four workflows: capture → organize, understand → review, ideate → implement, and plan → execute.

Rather than replicating Notion's general-purpose database system, Mementos provides specialized experiences built on a shared document, metadata, relationship, search, and automation engine.

## 2. Target user and goals

The initial target is an individual developer and learner who works across desktop, tablet, mobile, and external coding agents, and operates a modest always-on home server.

- Capture thoughts immediately without mandatory categorization.
- Turn ideas into actionable work without duplicating documents.
- Maintain portable technical documentation and connected knowledge.
- Convert study material into active recall and scheduled practice.
- Organize daily tasks, meetings, reminders, and deadlines.
- Enable agents to retrieve precise context and safely modify workspace content.
- Retain ownership of data and avoid public infrastructure requirements.

## 3. Product principles

1. Markdown is the canonical written content, not an editor-specific JSON format.
2. Capture first; organization is optional until needed.
3. One document can acquire multiple capabilities without duplication.
4. Specialized views share domain entities and consistent navigation.
5. Local ownership, privacy, portability, and recoverability are defaults.
6. Human and agent clients use the same application API and permissions.
7. Prefer a small operational footprint and incremental delivery over premature complexity.
8. External publication and executable content require explicit authorization.
9. Progression is feedback, not payment: XP, levels and medals reflect real study and shipped work, stay opt-in and never punish inactivity.

## 4. Scope and information architecture

| Entity | Responsibility |
|---|---|
| Workspace | Personal data and settings boundary |
| Area | Broad context such as development, education, or personal life |
| Project | Goals, notes, tickets, workflow, and integrations |
| Collection | Hierarchical grouping of documents |
| Notebook | Structured study or knowledge collection with chapters |
| Note | Stable Markdown document with metadata and capabilities |
| Ticket | Structured work item linked to a note |
| Task | Independently trackable action or checklist item |
| Event / Reminder | Scheduled activity or notification |
| Flashcard | Reviewable question and answer with scheduling state |
| Progression record | Append-only XP events, derived levels and skill ranks, opt-in challenges, achievements and medals |
| Attachment | File associated with one or more documents |
| External link | Mapping to an external issue, project, or event |

Notes have stable identifiers, titles (optional at capture), Markdown bodies, timestamps, revisions, tags, typed properties, internal links, and optional project or collection membership. A note may be linked to multiple contexts without copying its body. Structured capabilities such as tickets and flashcards maintain their own state. Promotion preserves the original note identity and history.

## 5. User experience

Desktop: left navigation with areas, projects, collections, favorites; central editor or active view; optional right inspector for properties, outline, backlinks and attachments; open-note tabs; keyboard-driven command palette and global search.

Mobile: responsive installable PWA, immediate quick capture, recent notes, Today and simplified navigation. Tablet: adaptive two-pane layout for reading PDFs and taking notes side by side.

### 5.1 Mobile navigation, hub menu and quick capture (design contract)

- **UX-NAV-01 — Bar geometry:** five slots: **Today · Inbox · Menu (centre hub) · Study · last dynamic slot**. The bar is a straight full-width paper panel, 80px tall with 20px top corners, flush to the bottom; items are centred vertically. The focused item shows only a 56px red circle floating at `top:-28px` with a 68px ink cut-out behind it (no ring, border or shadow); its label stays visible in red-deep shifted 14px down. Every target is at least 44×48px with a visible cyan focus ring.
- **UX-NAV-02 — Dynamic last slot:** the fifth slot defaults to **Notes**. Choosing a section from the hub (Projects, Knowledge, Calendar, Profile, Workspace) replaces the Notes slot with that section's icon and label, and that slot takes focus. Notes moves into the hub grid while it is out of the navbar; choosing Notes from the hub restores it to the slot. **Capture** is an action and never takes a slot. The Menu hub button is focused only while the hub is open (red circle only, no spark badge), never while the user is already inside a hub destination.
- **UX-NAV-03 — Hub menu:** pressing centre **Menu** opens a 3×2 grid of cut-corner plates above the bar over a dark scrim (ink 80% + blur/desaturate). The grid lists **only sections outside the navbar** — Today, Inbox and Study never appear; the current hub destination is hidden and Notes appears in its place; Capture is always present as the red action plate. Only the plates or the navbar are clickable while open (background content is inert); tapping outside the plates, pressing Escape, or pressing Menu again closes it and returns focus to the previously focused slot.
- **UX-NAV-04 — Note creation menu (mobile Notes FAB + web top-bar New, same actions/order):** on mobile the 56px FAB appears **only on the Notes page** at `bottom:128px`. Closed state = red cut-corner plate with white plus; open state = ink cut-corner plate with white X (clear state change). Opening it fans out a vertical speed-dial with six actions in this order: **Quick note, Note, Checklist, Task, Reminder, Study card**, each a 38px round icon button with a small mono label; Quick note is the primary gold action. On web there is no FAB: the top-bar primary **New** button uses the same red plus → ink X state switch and opens the same six actions in the same order as a 3×2 popover; `C` opens Quick note directly. Quick note opens the titleless capture sheet (Save to Inbox); Note / Checklist / Task / Reminder / Study card open a typed form (mobile bottom sheet, web paper dialog) with shared fields: **Task** and **Reminder** include date + time and a checked **Sync to Calendar** toggle (calendar event preview), **Study card** has front/back and stays DRAFT until reviewed, and **every type** exposes Related Project, Notebook / deck and Tags so nothing is orphaned. Clicking the background scrim, Cancel/X, Escape or submitting closes the layer and returns focus. The hub **Capture** plate opens the Quick note sheet as an action.
- **UX-NAV-05 — Quick capture sheet:** titleless paper sheet with textarea, Save to Inbox/Cancel; queued offline captures sync later.

### 5.2 Per-view visual and interaction requirements

- **UX-VIEW-01 — Contextual metadata:** every element on a page must serve that page's context. Calendar headers show date information only (no level/XP); Today shows agenda/due items rather than a level panel; Profile owns level, XP, skills, medals and ledger. Each view declares its primary focus, secondary content and chrome metadata; colour roles stay consistent: red = primary action/current focus, gold = reward/XP/today, cyan = state/focus ring/weekends; shape plus colour (never colour alone) marks selection, holidays, blocked items and today. **Gold is never text on paper or red:** use red-deep or ink on paper, white on red, and keep gold for ink surfaces or gold backgrounds with ink text (contrast tokens in docs/ui/background-contrast-and-palette.md).
- **UX-VIEW-02 — Calendar:** day numerals are white on weekdays, cyan on Saturdays and red on Sundays/workspace holidays; today adds a gold frame and gold spark. Every day numeral mixes character styles — outlined, ink tile, round badge and slanted slab — with per-digit rotation, lift and scale, so a two-digit day may pair two styles; weekday labels also vary lettering (display, serif italic, sans, slab) and rotation. Mobile keeps the month grid fixed on top with compact prev/next month buttons (44px hit area, 30px visual plate); event chips stay limited to meaningful labels (STUDY · 12 on today, HOLIDAY), never per-day counts. The scrollable month list below **defaults to items from today onward in the current month, ordered nearest-first**; tapping a day filters to only that day (possibly empty state with guidance); tapping the same day again or the month title shows the **whole current month**; changing month resets the filter to that month. Today items carry a gold ★ TODAY flag and highlighted card; list order is chronological ascending. Unrelated progression data never appears in Calendar.
- **UX-VIEW-03 — Profile dossier:** Profile presents an editable identity block (display name, handle, birthday with derived age, timezone, bio) beside a command menu of all five sections — Identity, Attributes, Progression, Medals, Ledger — where the focused section (red plate, cyan outline, gold offset) drives a separate detail block. The edit dialog updates both desktop and mobile mockups; the same pattern applies on mobile with compact section tabs.
- **UX-VIEW-04 — Study:** all seven session modes (Review, Quiz, Free recall, Practice, Focus, Mixed, Exam simulation) are visible as command plates; the focused mode drives a session-preview brief. The session card shows the source reference, a Reveal answer toggle, a DRAFT stamp for unreviewed agent cards, and FSRS rating plates with interval + XP hints (Again 1d·0, Hard 3d·4, Good 7d·8, Easy 14d·12 XP). Progress by topic reflects review records, never time spent.
- **UX-VIEW-05 — Projects:** project tabs (Overview, Notes, Issues, Roadmap, Activity, Settings) sit above issue lenses **Board · Backlog · Roadmap · Ticket**. The Board uses Backlog → Ready → In Progress → Review → Done with WIP counters shown in text on WIP-limited columns, Blocked as an independent hazard chip (not a column), priority letters and labels; Ticket keeps the body in the linked note and guards publishing with a preview/selected-public-content step.
- **UX-VIEW-06 — Motion & liveliness:** clickable components (calendar days, prev/next arrows, tabs, rails, hub plates, FAB actions, buttons, repeaters, form controls) respond to hover with a short 120–160ms transition — 1–3px lift, 1.02–1.08 scale, border/background colour shift or hard-shadow growth — and to press with a small scale-down; all motion is disabled under `prefers-reduced-motion: reduce`.

| View | Purpose |
|---|---|
| Today | Agenda, pending tasks, reminders and due reviews |
| Inbox | Unprocessed captures |
| Notes | General document explorer |
| Projects | Project overview, notes, issues, board, roadmap, activity, settings |
| Knowledge | Connected reference material and documentation |
| Study | Notebooks, cards, exercises and sessions |
| Calendar | Events, deadlines and scheduled sessions |
| Search | Global retrieval and filters |
| Archive / Trash | Inactive content and reversible deletion |
| Profile | Level, XP bar, skill attributes, challenges, medals and XP activity ledger |

## 6. Functional requirements

Priorities are assigned by delivery phase (P1–P5), not by permanent importance.

### 6.1 Notes and capture (P1)

- **NOTE-01:** Create, read, edit, archive, trash, restore and permanently delete notes; destructive actions require explicit confirmation.
- **NOTE-02:** Capture a titleless note into Inbox with optional project, tags or template; organize it later.
- **NOTE-03:** Organize notes in hierarchical collections and connect them through tags and stable internal links; display backlinks.
- **NOTE-04:** Support favorites, recent notes, revision history and restoration of a previous revision without losing subsequent history.
- **NOTE-05:** Import Markdown and export individual notes or the entire workspace, including metadata and attachments in a documented format.
- **NOTE-06:** Attach files, including Markdown and PDF; preserve filenames and validate upload limits and access.

### 6.2 Markdown editor (P1; advanced enhancements later)

- **EDIT-01:** Provide source, live preview and reading modes, plus split source/preview.
- **EDIT-02:** Support GitHub Flavored Markdown, tables, checklists, fenced code, syntax highlighting, internal links and note autocomplete.
- **EDIT-03:** Support KaTeX mathematics, Mermaid diagrams, callouts, section folding, outline and keyboard shortcuts.
- **EDIT-04:** Preserve source Markdown through editing and export; sanitize rendered content and prevent unsafe HTML or scripts.
- **EDIT-05:** Autosave drafts and detect concurrent changes using expected revisions; never silently overwrite newer content.

### 6.3 Templates (P1 basic; P2–P4 domain templates)

Templates define initial Markdown, required and optional typed fields, default tags, available actions, capabilities and validation rules. Users can create, edit, import and export templates.

| Category | Built-in templates |
|---|---|
| General | Blank, quick, daily note |
| Personal | Reminder, shopping list, daily checklist |
| Projects | Idea, feature request, bug report, task |
| Technical | ADR, RFC, technical reference, code snippet |
| Research | Research note, experiment, source note |
| Study | Cornell note, concept, lecture, worked example |
| Meetings | Agenda, meeting notes, decisions |
| Documentation | Tutorial, how-to, explanation, reference (Diátaxis) |

### 6.4 Developer workspace (P2)

- **PROJ-01:** Create local or GitHub-linked projects with overview, notes, issues, board, roadmap, activity and settings.
- **PROJ-02:** Promote an existing note into an idea, feature, bug or task using a template while retaining private content and identity.
- **PROJ-03:** Provide list and Kanban views with configurable statuses; defaults: Backlog → Ready → In Progress → Review → Done. Blocked is an independent property.
- **PROJ-04:** Support priority, labels, deadlines, relationships and WIP limits. Advanced milestones, cycles and flow metrics (throughput, work item age, cycle time) are optional later enhancements.
- **PROJ-05:** Expose issue lenses Board, Backlog, Roadmap and Ticket over the same issue set; show WIP counters in text on WIP-limited columns, keep Blocked an independent hazard chip, and keep ticket bodies in the linked note (see UX-VIEW-05).
- **GH-01:** Connect repositories; import issues; synchronize mapped fields; support labels and milestones.
- **GH-02:** Import GitHub issue templates from `.github/ISSUE_TEMPLATE/`, including YAML issue forms and Markdown templates. Respect supported configuration and validation; flag unsupported fields instead of silently dropping them.
- **GH-03:** Render a publication preview, search for potential duplicates, warn about secrets and private paths, and publish only explicitly selected public content after authorization.
- **GH-04:** Keep private notes distinct from the published issue body; retain external identifiers and synchronization status.
- **GH-05:** Integrate GitHub Projects V2 through GraphQL. GitHub owns synchronized fields in linked projects; Mementos owns private content. Avoid competing sources of truth.

### 6.5 Knowledge and study (P3)

- **KNOW-01:** Organize notebooks, books, chapters, concepts, references, exercises and related notes hierarchically and through links.
- **KNOW-02:** Display PDFs with PDF.js alongside notes; index extractable text and retain page references where available.
- **STUDY-01:** Provide Cornell notes with cues/questions, notes and summary; hide answers during recall.
- **STUDY-02:** Create flashcards from notes or manually; retain source references. Agent-generated cards and exercises remain drafts until reviewed.
- **STUDY-03:** Schedule reviews using FSRS via `ts-fsrs`; persist review history and scheduling state separately from Markdown.
- **STUDY-04:** Provide review, quiz, free recall, practice, focus, mixed review and exam simulation sessions, with appropriate feedback and progress history.
- **STUDY-05:** Support active recall, spaced repetition, practice testing, self-explanation and interleaving. Highlighting and rereading are complementary rather than the primary study workflow.
- **STUDY-06:** Track progress by topic and notebook using review and exercise records, without equating time spent with mastery.
- **STUDY-07:** Present all seven session modes as visible command plates with a preview block that updates with the focused mode (see UX-VIEW-04); rating plates expose interval and XP hints, and source-linked draft cards remain marked DRAFT.

### 6.6 Personal planning (P4)

- **PLAN-01:** Support tasks, temporary lists, daily checklists, reminders, due dates, recurring events and calendar views.
- **PLAN-02:** Aggregate tasks, deadlines, reminders, events and study sessions in Today and Calendar.
- **PLAN-03:** Link meeting notes to calendar events, agendas, decisions and follow-up tasks.
- **CAL-01:** Connect Google Calendar, import events and support authorized event creation or updates; define ownership for synchronized fields.
- **CAL-02:** Use incremental sync tokens where supported, polling, manual refresh, retry/backoff and visible sync status. Handle expired tokens with a full resync.
- **CAL-03:** Validate a private-network-compatible OAuth flow before implementation; desktop CLI OAuth with PKCE and loopback redirect is a candidate, not a finalized design.
- **PLAN-04:** Calendar renders weekdays in white, Saturdays in cyan and Sundays/workspace holidays in red, with mixed ransom numeral styles and varied weekday lettering; mobile month grid stays fixed with prev/next month buttons while only the month list scrolls — default remaining from today, day filter, whole-month toggle via the same day or month title, today flags (see UX-VIEW-02). Calendar surfaces date-related events, deadlines and linked notes only — never level or XP metadata.

### 6.7 Interactive cells (P5)

- **CELL-01:** Explicitly enable execution for selected code blocks; ordinary fenced code remains inert.
- **CELL-02:** Display results and errors inline; allow cancellation and bounded execution.
- **CELL-03:** Evaluate browser-based Python (Pyodide), JavaScript sandbox, isolated HTML/CSS preview and SQLite WASM for SQL.
- **CELL-04:** Isolate execution from application credentials, storage and private data; restrict network access, time and resources. A Web Worker alone is not a security boundary.
- **CELL-05:** Do not execute arbitrary shell commands, compiled Rust or untrusted server-side programs in the initial product.

### 6.8 Gamification and progression (P2–P4)

Study and project work feed an opt-in, local progression system inspired by RPG/Persona-style leveling. It is feedback on real work, not a currency or a mastery score.

- **PROG-01:** Maintain an append-only XP ledger as the source of truth; derive levels, skill ranks and progress bars from it. Awards are idempotent, transactional and minted only from canonical domain events (review logs, completed sessions, ticket transitions, completed planned sessions). No XP for time spent, opening notes, creating content or comments; no negative XP; agents and API keys go through the same path and can never self-claim XP.
- **PROG-02:** Award XP by skill: **Recall** from flashcard ratings (Again 0, Hard 4, Good 8, Easy 12, first review window only, interval ≥30d bonus), **Practice** from completed study sessions, **Consistency** from completed planned sessions and returning after a gap, **Craft** from the first transition of a ticket to Done scaled by user-set effort (S/M/L) and from completed tasks, **Knowledge** from study milestones such as completing a guide or linking a verified source (kept small to avoid rewarding hoarding). Difficulty-scaled rewards, daily soft caps and diminishing returns limit farming easy content.
- **PROG-03:** Provide a Profile with overall level and rank title, XP bar with next-level threshold, and five skill attributes (Knowledge, Recall, Practice, Craft, Consistency) with star ranks. XP reflects effort and activity, never mastery.
- **PROG-04:** Provide achievements and medals that are additive and never revoked: criteria visible, locked medals show honest progress, no variable-ratio/loot-box mechanics and no teasing animations.
- **PROG-05:** Provide opt-in daily/weekly challenges (seeded or user-authored) with explicit goals and progress; challenges can be dismissed or hidden, failure carries no penalty, and no streak-loss/guilt mechanics or nag notifications exist.
- **PROG-06:** Celebrate level-ups with a skippable, reduced-motion-safe overlay carrying equivalent text for assistive technology; it never blocks study or work.
- **PROG-07:** Allow disabling progression entirely in Settings (hides XP UI, challenges and celebrations while keeping ledger data exportable). No public leaderboards, no social comparison, no notifications about inactivity.
- **PROG-08:** Ship research-grounded rules and tests: unit tests for XP mapping, caps, idempotency, level curve and achievement criteria; API integration tests for exactly-once awards; UI tests for Profile, challenge controls and level-up accessibility; include progression in full workspace export.
- **PROG-09:** Profile follows the configurable dossier pattern (UX-VIEW-03): editable display name, handle, birthday (deriving age), timezone and bio; Identity/Attributes/Progression/Medals/Ledger presented as a visible command menu where focus drives a separate detail block.

## 7. Search and context engine (P1 core; P2 agent retrieval)

- **SEARCH-01:** Use SQLite FTS5 and BM25 for full-text retrieval across titles, Markdown, headings, tags, properties, code and extractable attachment text. Use SQLite JSON functions for dynamic properties, trigram indexing where appropriate, and evaluate `spellfix1` for typo-tolerant search when needed.
- **SEARCH-02:** Filter by project, collection, template/type, tags and lifecycle state; return ranked excerpts, section identifiers, note IDs, titles, timestamps and links.
- **SEARCH-03:** Support multi-query retrieval, field selection, bounded results, stable pagination, section-level reads and optional relationship expansion.
- **SEARCH-04:** Keep the index consistent with edits, restores and deletions; provide a rebuild mechanism. Search must respect access permissions.
- **SEARCH-05:** Defer embeddings and semantic search until lexical retrieval has been evaluated against real usage. Evaluate `sqlite-vec` or `Vec1` as future vector-search candidates only after that evaluation; do not introduce an external vector database, search engine or graph database without a demonstrated need.

## 8. API, CLI and agent integration

Design shared API contracts in P1; deliver core CLI and MCP operations in P2. All clients invoke the same domain services, validation, authorization and revision checks. Define contracts with Zod 4 schemas; the server surface starts on TanStack Start Server Routes and Server Functions, uses Better Auth for authentication, and emits structured logs with Pino. Evaluate oRPC as the preferred type-safe API layer with OpenAPI support for web, CLI and MCP consumers, and evaluate whether TanStack Start can fully replace Fastify without compromising API, authentication, streaming, background-job and external-client requirements; retain Fastify as a justified alternative if limitations appear. Domain logic must remain independent of the HTTP framework and reusable by every consumer. Detailed API decisions belong in ADRs.

### CLI

```sh
mementos capture "Explore incremental indexing" --project pi-review
mementos search "semantic diff" --project pi-review --json
mementos note create --template adr --project pi-review --file ./decision.md
```

Command families: `capture`, `search`, `note read/create/edit/archive/delete`, `project list`, `issue create/publish`, `study due/session`, `sync`. Domain commands become available with their respective modules. Build the CLI with Commander.js against shared contracts.

Requirements: stable JSON output, human-readable output, stdin, connection profiles, Fish/Bash/Zsh completion, batch operations, consistent exit codes and dry runs for external effects.

### MCP

| Tool | Capability |
|---|---|
| `search` | Cross-domain multi-query retrieval |
| `read` | Read multiple entities or selected sections |
| `create` | Create notes, tickets, tasks or cards |
| `update` | Modify existing entities with revision checks |
| `archive` | Archive, trash or restore |
| `project` | Project and ticket operations |
| `study` | Cards and sessions |
| `calendar` | Planning operations |
| `github` | Import, synchronize and publish |

Use the MCP TypeScript SDK, typed discriminated schemas, compact responses, bounded batch operations, idempotency keys, field selection and stable pagination. Separate read, write and external publication scopes. Provide remote Streamable HTTP and local stdio adapter modes. Validate Origin for HTTP MCP. Distribute an Agent Pi skill explaining when and how to use Mementos without requiring a large system prompt.

## 9. Architecture and technology baseline

### 9.1 Technical decision policy

Classify technologies in three categories before they become commitments:

1. **Selected baseline** — selected to start the project and required unless an ADR replaces them.
2. **Research and validation candidates** — require prototypes, compatibility checks or maintenance/licence review before adoption.
3. **Deferred capabilities** — introduced only when a concrete requirement demonstrates the need.

Before promoting an experimental technology to a requirement: consult current official documentation, verify stability and maintenance, review licenses, check stack compatibility, evaluate alternatives, validate self-hosting requirements, build a minimal prototype where appropriate, and record the decision in an ADR under `docs/adr/`. Never add a technology only because it is new, and never add redundant dependencies. This PRD defines requirements and technical direction, not an exhaustive implementation specification; detailed architecture belongs in technical documents and ADRs.

### 9.2 Architecture

Use a TypeScript **Modular Monolith** combining Vertical Slice Architecture, explicit domain boundaries, shared application services, dependency inversion where justified, Architecture Decision Records and architecture fitness functions. Organize modules around product capabilities and domains, avoiding unnecessary layers and abstractions. The web app, CLI and MCP must share contracts, business rules, authorization and use cases. Domain logic must not depend directly on React, TanStack Start, Drizzle or external integrations.

Domain modules: notes, projects, tasks, knowledge/study, calendar, search, attachments, templates, progression, integrations, authentication and audit. Background jobs and synchronization are first-class domain concerns. Use Knip to detect unused files, exports and dependencies, and dependency-cruiser to enforce architectural boundaries and prevent circular dependencies. Evaluate Effect selectively for complex concurrency, retries, typed errors and resource management; do not adopt it transversally without validating complexity and maintainability. Avoid microservices, Redis, full event sourcing, full CQRS and unnecessary standalone services.

### 9.3 Selected baseline stack

| Area | Selected baseline |
|---|---|
| Language / runtime | TypeScript in strict mode; Node.js LTS |
| Frontend | React; TanStack Start (full-stack framework); TanStack Router for type-safe routing; TanStack Query for server state and caching. Introduce TanStack Form, TanStack Virtual, TanStack Table and TanStack Pacer incrementally when concrete requirements appear — do not add every TanStack library at project start |
| UI and design system | Tailwind CSS v4; shadcn/ui components; Base UI preferred primitives for accessibility; Lucide icons; Motion for animations that CSS cannot handle adequately; CSS custom properties for design tokens; dnd-kit for drag and drop. Build a consistent, responsive, mobile-first, accessible design system (WCAG 2.2 AA) with light and dark themes and a native-like PWA experience across desktop, tablet and mobile |
| Editor and document rendering | CodeMirror 6 as initial Markdown editor; remark and rehype pipeline; GitHub Flavored Markdown; KaTeX; Mermaid; PDF.js; ts-fsrs. Markdown remains the canonical written format regardless of editor; evaluate Milkdown as a visual-editing alternative |
| PWA and offline | vite-plugin-pwa; Workbox; Service Workers; IndexedDB; TanStack DB as preferred candidate for reactive collections, optimistic updates and local persistence; Dexie.js as an alternative for IndexedDB management. Add offline-first capabilities incrementally starting with note capture, drafts and pending synchronization operations. Do not assume TanStack DB provides a complete synchronization protocol or conflict resolution automatically |
| Backend and API | TanStack Start Server Routes and Server Functions; Zod 4 for validation and contracts; Better Auth for authentication; Pino for structured logging; Commander.js for CLI; MCP TypeScript SDK for agents. Evaluate oRPC as preferred type-safe API layer with OpenAPI support, and evaluate TanStack Start versus Fastify as described in §8 |
| Database and persistence | SQLite as the stable primary engine for the MVP; Drizzle ORM; Drizzle Kit migrations; `node:sqlite` as preferred driver subject to compatibility; `better-sqlite3` as alternative; direct SQL for advanced features not covered well by the ORM |
| Toolchain | pnpm with pnpm Workspaces; Vite+ preferred with the VoidZero/Oxc ecosystem: Vite, Rolldown, Oxlint, Oxfmt, Vitest, tsdown for distributable packages and Vite Task for task execution/caching; TypeScript type checking; evaluate TypeScript Native Compiler (`tsgo`) when compatibility is sufficient. Validate Vite+ integration with TanStack Start, vite-plugin-pwa, Vitest Browser Mode and pnpm Workspaces; if Vite+ has limitations, use the corresponding tools independently. Do not include ESLint, Prettier, Jest, Webpack, Turborepo or Nx by default when the selected toolchain covers those responsibilities. Keep standard scripts in `package.json` so developers, CI and agents run common operations without toolchain-internal commands |
| Testing and verification | Vitest for unit and integration tests; Vitest Browser Mode for component testing in real browsers; Playwright for E2E; fast-check for property-based and model-based tests; MSW for external API simulation; axe-core for accessibility testing; Playwright visual comparisons for visual regression; Lighthouse CI for performance budgets when appropriate. Evaluate StrykerJS for mutation testing and k6 for load testing only when a concrete need exists |
| Formal verification | Quint (based on TLA+ logic) for specification and formal verification of critical protocols; specifications kept separate from production code (for example `specs/formal/sync.qnt`, `revisions.qnt`, `jobs.qnt`, `github.qnt`) |
| Security and dependencies | Better Auth; scoped revocable agent credentials; Gitleaks; OSV-Scanner; Trivy; Renovate; actionlint; Hadolint |
| Deployment and operations | Node.js LTS; Docker Compose; Debian home server; Tailscale Serve; private HTTPS; structured Pino logging; automated backups; restore verification; health checks. Evaluate OpenTelemetry when operational complexity justifies distributed observability; prioritize low CPU, RAM and storage use; no external cloud services required for core functionality |

### 9.4 Database and persistence requirements

Use SQLite as the initial source of truth, storing original Markdown text; large attachments reside in local file storage. Configure WAL mode, foreign keys and constraints, and transactions for related state changes. Use optimistic concurrency control and explicit document revisions. Protect concurrent updates with expected revisions and never silently overwrite newer content. Use the SQLite Online Backup API or an equivalent consistent backup mechanism, and provide verified restore procedures. Export must preserve Markdown portability. Maintain stable identifiers, revisions, relationships, external mappings, review logs, the append-only XP ledger, achievement/challenge state and durable background jobs. Direct SQL is allowed for advanced features not adequately covered by Drizzle. Do not introduce Redis, PostgreSQL, Rust services or microservices without a demonstrated need.

### 9.5 Database research and validation candidates

Evaluate these candidates through prototypes, never as assumed drop-in replacements:

- **Turso Database** (formerly Limbo) is the primary candidate for a possible future replacement of SQLite, but adopt it only after validating maturity and compatibility.
- **libSQL**, **PGlite**, **SQLite Sync**, **cr-sqlite**, **PowerSync** and **ElectricSQL** are research candidates for embedded/browser deployment and synchronization.

Validation checklist: Drizzle and Better Auth compatibility; SQL compatibility; transactions and concurrency; full-text search; browser/WASM persistence; backups and recovery; bidirectional synchronization; fully self-hosted deployment; licenses; performance and resource consumption. Do not assume these solutions are compatible with each other or with SQLite as the originating database.

### 9.6 Synchronization and data integrity

Design an offline-first strategy that can evolve toward local-first when technically justified. Cover stable entity identifiers, optimistic concurrency control, idempotency keys, durable operation queues, Transactional Outbox where appropriate, retry policies with backoff, change tracking, revision history, conflict detection and resolution, tombstones when necessary, duplicate-operation protection and recovery from interruptions during synchronization.

Evaluate TanStack DB, Turso Sync, SQLite Sync and cr-sqlite before implementing a custom synchronization engine. Consider SQLite Session Extension for change tracking if compatible with the synchronization design. Consider Yjs or Automerge only if concurrent-editing requirements justify document-level CRDTs. Never silently discard Markdown content because of conflicts between devices.

### 9.7 Repository layout

Proposed repository structure (detailed decisions may refine it in ADRs):

```text
apps/
  web/             # TanStack Start app (web UI + server routes/functions)
  cli/             # Commander.js CLI
  mcp/             # MCP TypeScript SDK adapters
packages/
  contracts/       # Zod 4 schemas and shared API contracts
  client/          # API client shared by web/CLI/MCP
  domain/          # framework-independent domain modules and use cases
  markdown/        # CodeMirror/remark/rehype rendering and sanitization
  templates/
  study/
  ui/              # Tailwind v4, shadcn/ui, Base UI components and tokens
specs/
  formal/          # Quint specifications for critical protocols
docs/
  adr/             # Architecture Decision Records
  research/
  ui/
deploy/            # Docker Compose, Debian deployment and backup tooling
```

### 9.8 Deferred capabilities

Introduce only with a demonstrated requirement: embeddings/semantic retrieval; external search, vector or graph databases; document-level CRDTs; SQLCipher unless database-encryption requirements cannot be met by OS storage; OpenTelemetry; StrykerJS; k6; Effect beyond targeted use cases; a standalone Fastify server if TanStack Start proves sufficient.

## 10. Deployment, security and offline behavior

Deploy on the private Debian home server with Node.js LTS and Docker Compose. Bind the application to loopback (including host-side container port mapping), expose private HTTPS through Tailscale Serve, and restrict access using tailnet rules. Do not use Funnel, public ports or direct LAN exposure. Require health checks and structured Pino logging.

- Use Better Auth in addition to network access; issue revocable, scoped agent tokens and audit agent writes/external actions with actor, operation, target and outcome.
- Protect integration credentials and backups; exclude secrets from logs, search results and exports by default. Run Gitleaks, OSV-Scanner and Trivy in security checks; maintain dependency updates with Renovate; lint workflows with actionlint and container files with Hadolint.
- Sanitize Markdown and attachment previews; validate uploads and prevent path traversal.
- Use outbound polling rather than requiring public webhooks. Show last successful sync, errors and retry state.
- Install the PWA on supported browsers with vite-plugin-pwa/Workbox and Service Workers; support offline quick capture and local drafts in IndexedDB, then synchronize on reconnection. Start with capture, drafts and pending operations; do not promise full offline workspace replication in P1. Treat TanStack DB (or Dexie.js as alternative) as the local data layer candidate, not as an automatic sync/conflict solution.
- Make local caching configurable for privacy; support share-target capture where available.
- Detect conflicting revisions and preserve both versions until resolved; retries must not create duplicate notes or external issues. Follow the data-integrity strategy in §9.6.
- Automate consistent database and attachment backups using the SQLite Online Backup API or an equivalent mechanism; document and test restoration. Support complete workspace export independently of backup format.
- Evaluate OpenTelemetry when operational complexity justifies it, and SQLCipher only if a database-encryption requirement cannot be met by OS storage. Prioritize low CPU, RAM and storage consumption; core features must not require external cloud services.

## 11. Delivery roadmap and acceptance gates

| Phase | Scope | Exit gate |
|---|---|---|
| P1 — Foundation (MVP) | Notes, capture, collections, basic templates, Markdown, search, revisions, attachments, responsive PWA, Better Auth authentication, backup, foundational tests | Capture offline, reconnect without duplication, edit and retrieve notes, restore a revision, export Markdown and restore a backup on the target server |
| P2 — Developer workspace | Projects, tickets, Kanban, GitHub, CLI, MCP; progression ledger, ticket Craft XP and Profile basics | Promote a note into a ticket, publish approved content without leaking private notes, sync status, retrieve/edit through CLI and MCP with revision protection, complete a ticket to see an idempotent XP entry and level progress |
| P3 — Knowledge & study | Notebooks, PDF, Cornell, cards, FSRS, sessions; study XP by skill, medals and level-up celebration | Create source-linked cards, complete reviews, persist scheduling and study history, read a PDF beside notes, earn skill XP and unlock a medal |
| P4 — Personal planner | Calendar, reminders, recurrence, meetings, Google Calendar; optional challenges and task XP | Link meeting notes and tasks, display deadlines, sync events over private deployment and recover from sync errors, run an opt-in challenge with no penalty |
| P5 — Advanced | Interactive cells, semantic retrieval, automation, advanced offline/local-first evolution | Demonstrate isolated bounded execution, validate retrieval and synchronization improvements against baselines, and pass formal verification review for new critical protocols |

No calendar dates or staffing assumptions are committed. Build vertical slices with tests and deployable increments rather than implementing all domains simultaneously. Research candidates are prototyped behind ADRs and do not block baseline delivery.

## 12. Quality and validation

### 12.1 Testing stack and scope

- Vitest for unit and integration tests, including domain rules, template validation, revision conflicts, scheduling integration and exactly-once progression rules.
- Vitest Browser Mode for component tests in real browsers.
- Playwright for end-to-end coverage of desktop/mobile capture, editor, search, offline recovery and core workflows; Playwright visual comparisons for visual regression testing.
- fast-check for property-based and model-based tests of invariants, parsers, revision logic and synchronization operations.
- MSW for simulating external APIs (GitHub, Google Calendar and other integrations) in tests; use temporary SQLite databases for persistence tests.
- axe-core for accessibility testing; Lighthouse CI for performance budgets when appropriate.
- Evaluate StrykerJS for mutation testing and k6 for load testing only when a concrete need exists.

Test migrations, backup restoration, permissions, Markdown XSS, malicious uploads, idempotent retries, integration failures, conflict preservation and progression rules (XP mapping, caps, exactly-once awards, disable switch). Validate PWA behavior on actual target Android and tablet browsers.

### 12.2 Formal verification

Use Quint, based on TLA+ logic, for selective specification and model checking of critical protocols; keep specifications separate from production code under `specs/formal/` (for example `sync.qnt`, `revisions.qnt`, `jobs.qnt`, `github.qnt`). Apply formal verification selectively to offline synchronization, concurrent editing, revision management, conflict resolution, background jobs, retry and idempotency protocols, GitHub synchronization, data integrity and concurrent operations from web, CLI and MCP.

Complement formal models with fast-check properties and tests against the real implementation. Model verification is not an automatic proof of correctness of the TypeScript implementation. Do not require formal specifications for simple CRUD, visual components or features without relevant concurrency or consistency risk.

### 12.3 Quality execution strategy

Separate verification by cost and trigger:

- **Fast checks** — formatting, linting, type checking and relevant unit tests on every change.
- **Integration checks** — database, services, API and contracts when those boundaries change.
- **Comprehensive checks** — E2E, formal verification, mutation testing, visual regression and performance on schedule or before release, not automatically after every code edit.

Use standard `package.json` scripts so CI, developers and agents run the same commands.

Proposed success indicators (targets to be established after baseline measurement): capture completion time, search relevance and latency, successful offline recovery, absence of silent data loss, successful backup restoration, agent retrieval payload size and turns, publication/sync reliability, and server CPU/RAM usage under representative personal workloads.

## 13. Non-goals

Real-time multi-user collaboration, document-level CRDTs unless concurrency requirements justify them, generic Notion-style databases, plugin marketplace, mandatory built-in AI, public hosting, microservices, Redis, full event sourcing, full CQRS, unnecessary standalone services, external vector/search/graph databases without a demonstrated need, and arbitrary server-side code execution are excluded from the initial roadmap. Adding ESLint, Prettier, Jest, Webpack, Turborepo or Nx by default is also out of scope while the selected Vite+/Oxc toolchain covers those responsibilities. Public leaderboards, gacha/loot-box mechanics, purchasable XP or rewards tied to grades, and copying copyrighted game assets/music are also excluded. External agents provide AI assistance through the API/MCP.

## 14. Open decisions and risks

- Prototype CodeMirror mobile editing and live preview before committing to the full interaction design; evaluate Milkdown as a visual alternative while keeping Markdown canonical.
- Validate TanStack Start Server Routes/Functions against Fastify; evaluate oRPC with OpenAPI for web, CLI and MCP; confirm streaming, authentication, background jobs and external-client requirements before selecting.
- Prototype TanStack DB and Dexie.js in the browser; validate IndexedDB persistence, optimistic updates and offline queue behavior. Evaluate TanStack DB, Turso Sync, SQLite Sync and cr-sqlite before building a custom synchronization engine; do not assume any library provides complete conflict resolution.
- Validate SQLite-first storage, `node:sqlite`/`better-sqlite3` driver compatibility and lossless Markdown export against external editing expectations. Prototype Turso Database, libSQL, PGlite and other research candidates against the §9.5 checklist before considering replacement.
- Validate Vite+ integration with TanStack Start, vite-plugin-pwa, Vitest Browser Mode and pnpm Workspaces; confirm `tsgo`, `tsdown` and Vite Task behavior before relying on them.
- Validate Better Auth across web, CLI and MCP; validate Google OAuth and token lifecycle without public inbound access.
- Define supported GitHub issue-form fields, synchronization ownership and conflict handling in an integration specification.
- Prototype executable-cell isolation before shipping any execution capability; evaluate SQLCipher only if database-encryption needs exceed OS storage controls.
- Evaluate Effect, OpenTelemetry, StrykerJS and k6 only against concrete complexity or operational needs; record decisions in ADRs.
- Determine reminder delivery reliability on supported PWA platforms; do not assume background notifications work everywhere.
- Define backup retention, upload limits, performance budgets, offline cache policy and formal-verification scope against actual hardware and usage.
- Calibrate progression rewards, daily caps, level curve and challenges against real usage; measure whether XP motivates or distracts (opt-out rate, quality vs quantity) before surfacing it prominently.
- Validate background-audio licensing and credits (CC0/Pixabay/original) and keep default-off, volume and sensitivity rules.
- Product/package/domain/trademark availability and project licensing remain unverified.

## 15. Research and implementation references

These are study references, not instructions to copy source code. Review licenses before reuse. Clone relevant repositories into `~/dev/upstream/` when investigating their implementation.

| Reference repository | Study focus |
|---|---|
| [SilverBullet](https://github.com/silverbulletmd/silverbullet) | Markdown, CodeMirror, architecture and CLI |
| [Memos](https://github.com/usememos/memos) | Quick capture, API and MCP |
| [Trilium](https://github.com/TriliumNext/Trilium) | Note hierarchy, metadata and relationships |
| [Logseq](https://github.com/logseq/logseq) | Connected knowledge and flashcards |
| [AFFiNE](https://github.com/toeverything/AFFiNE) | Modular workspace UX |
| [Plane](https://github.com/makeplane/plane) | Software project workflows |
| [Vikunja](https://github.com/go-vikunja/vikunja) | Personal task views |
| [Kanboard](https://github.com/kanboard/kanboard) | Simple Kanban workflows |
| [Anki](https://github.com/ankitects/anki) | Review sessions |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | Review scheduling |
| [JupyterLite](https://github.com/jupyterlite/jupyterlite) | Browser execution |
| [marimo](https://github.com/marimo-team/marimo) | Interactive notebooks |

Technical stack references (verify current status, compatibility and licenses during discovery; record decisions in ADRs):

- Frontend/UI: [React](https://react.dev/), [TanStack Start](https://tanstack.com/start), [TanStack Router](https://tanstack.com/router), [TanStack Query](https://tanstack.com/query), [TanStack Form](https://tanstack.com/form), [TanStack Virtual](https://tanstack.com/virtual), [TanStack Table](https://tanstack.com/table), [TanStack Pacer](https://tanstack.com/pacer), [TanStack DB](https://tanstack.com/db), [Tailwind CSS v4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), [Base UI](https://base-ui.com/), [Lucide](https://lucide.dev/), [Motion](https://motion.dev/), [dnd-kit](https://dndkit.com/).
- Editor/rendering: [CodeMirror](https://codemirror.net/), [remark](https://github.com/remarkjs/remark), [rehype](https://github.com/rehypejs/rehype), [GitHub Flavored Markdown](https://github.github.com/gfm/), [KaTeX](https://katex.org/), [Mermaid](https://mermaid.js.org/), [PDF.js](https://mozilla.github.io/pdf.js/), [Milkdown](https://milkdown.dev/).
- Backend/validation/PWA: [Zod](https://zod.dev/), [Better Auth](https://better-auth.com/), [Pino](https://getpino.io/), [Commander.js](https://github.com/tj/commander.js), [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk), [oRPC](https://orpc.unnoq.com/), [Fastify](https://fastify.dev/), [vite-plugin-pwa](https://vite-pwa-org.netlify.app/), [Workbox](https://developer.chrome.com/docs/workbox), [Dexie.js](https://dexie.org/).
- Database/search: [Drizzle ORM](https://orm.drizzle.team/), [node:sqlite](https://nodejs.org/api/sqlite.html), [better-sqlite3](https://github.com/WiseLibs/better-sqlite3), [SQLite FTS5](https://www.sqlite.org/fts5.html), [SQLite Session Extension](https://www.sqlite.org/sessionintro.html), [spellfix1](https://www.sqlite.org/spellfix1.html), [sqlite-vec](https://github.com/asg017/sqlite-vec), [Turso](https://github.com/tursodatabase/turso), [libSQL](https://github.com/tursodatabase/libsql), [PGlite](https://pglite.dev/), [cr-sqlite](https://github.com/vlcn-io/cr-sqlite), [PowerSync](https://www.powersync.com/), [ElectricSQL](https://electric-sql.com/).
- Toolchain/quality/security: Vite+ and VoidZero/Oxc ecosystem (Vite, Rolldown, Oxlint, Oxfmt, tsdown, Vite Task), [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), [fast-check](https://fast-check.dev/), [MSW](https://mswjs.io/), [axe-core](https://github.com/dequelabs/axe-core), [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci), [Quint](https://github.com/informalsystems/quint), [Knip](https://knip.dev/), [dependency-cruiser](https://github.com/sverweij/dependency-cruiser), [Effect](https://effect.website/), [Gitleaks](https://github.com/gitleaks/gitleaks), [OSV-Scanner](https://google.github.io/osv-scanner/), [Trivy](https://trivy.dev/), [Renovate](https://docs.renovatebot.com/), [actionlint](https://github.com/rhysd/actionlint), [Hadolint](https://github.com/hadolint/hadolint), [Tailscale Serve](https://tailscale.com/kb/1312/serve), [OpenTelemetry](https://opentelemetry.io/).
- Product/domain: [Diátaxis](https://diataxis.fr/); [The Kanban Guide](https://kanbanguides.org/); [Cornell Note-taking System](https://lsc.cornell.edu/how-to-study/taking-notes/cornell-note-taking-system/); [GitHub documentation](https://docs.github.com/); [Google Calendar API](https://developers.google.com/workspace/calendar/api); [Model Context Protocol](https://modelcontextprotocol.io/); [MDN PWA documentation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps).
- Learning and product research: Dunlosky et al. (2013), *Improving Students’ Learning With Effective Learning Techniques*; Karpicke & Blunt (2011), *Retrieval Practice Produces More Learning than Elaborative Studying with Concept Mapping*; Kobayashi (2006), *Combined Effects of Note-Taking/-Reviewing on Learning and the Enhancement through Interventions: A Meta-Analytic Review*.
- Design delivery for the visual system, locked mobile nav, hub menu, backgrounds and component rules: `docs/ui/p5-asset-library.md`, `docs/ui/background-contrast-and-palette.md`, `docs/ui/persona5-visual-research.md`; validated in `design/mementos-p5/` artboards 21–30.

These references originate from the product discovery proposal; their current versions and implementation compatibility must be checked during technical discovery.

## 16. Implementation kickoff

Start with P1. Establish repository conventions, pnpm Workspaces, the Vite+ baseline (or independent equivalents if Vite+ validation requires fallback), TypeScript strict configuration, Tailwind CSS v4/shadcn/ui/Base UI tokens, Zod 4 shared contracts and TanStack Start foundations. Set up Drizzle with SQLite (node:sqlite subject to validation, better-sqlite3 fallback), migrations, Better Auth, Pino logging and standard `package.json` scripts. Set up the quality baseline: Oxlint/Oxfmt, type checking, Vitest, Vitest Browser Mode, Playwright, axe-core, MSW and fast-check; create ADR and Quint specification scaffolding for critical protocols.

Then implement a vertical slice: authenticate → capture Markdown → persist revision → search → reopen/edit → export. Extend to collections, templates, attachments, responsive layout, offline capture and backup/restore. Produce focused technical design documents and ADRs for unresolved decisions rather than treating this PRD as a finalized database schema or API specification. Introduce optional TanStack libraries, research candidates (TanStack DB, Dexie.js, Turso Database, sync engines, Milkdown, oRPC/Fastify alternatives, Effect) and deferred capabilities only when concrete requirements and validated prototypes justify them. Progression (XP ledger, Profile, medals, challenges) and optional background audio follow with P2–P4 (PROG-01..PROG-09) without blocking the P1 vertical slice.
