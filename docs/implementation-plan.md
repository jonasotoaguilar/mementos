---
title: implementation-plan
owner: mementos
sources: [PRD.md, design/mementos-p5/]
verified: 0000000
status: current
---
# Mementos — Implementation Plan

**Source:** `PRD.md` v0.1 (Draft) · **Date:** 2026-12-28 · **Status:** Working plan, pending kickoff
**Companion:** `docs/ui/persona5-design-language.md`, `docs/ui/views-and-components.md`

## 1. Objective

Build Mementos, a private, self-hosted, Markdown-first, agent-native personal workspace, as a TypeScript modular monolith. The plan turns PRD phases P1–P5 into ordered vertical slices, each with runnable proof, instead of building all domains at once.

## 2. Non-negotiable constraints (from the PRD)

- Markdown text is the canonical written content; SQLite stores it verbatim plus metadata, relationships, revisions and capability state.
- One document can acquire multiple capabilities (ticket, flashcard, task) without duplicating its body or losing its identity.
- Human and agent clients use the same domain services, validation, authorization and revision checks.
- No Redis, PostgreSQL, Rust services or microservices without demonstrated need. Outbound polling for integrations; no public webhooks.
- Loopback binding + HTTPS via Tailscale Serve only; application authentication is separate from network access. Never use Funnel or public ports.
- Deletions require explicit confirmation; external publication requires explicit authorization of selected public content.
- The P5-inspired visual language is a first-class deliverable: tokens and primitives in `packages/ui`, not ad-hoc CSS.

## 3. Technology baseline and repository layout

| Layer | Decision (PRD §9, with kickoff choices) |
|---|---|
| Runtime / packages | Node 22, TypeScript strict, pnpm workspaces |
| Web | React, Vite, Tailwind CSS, Radix UI, TanStack Router/Query, CodeMirror 6, remark/rehype |
| Server | Fastify, SQLite (WAL, foreign keys), Drizzle migrations, FTS5 + BM25 |
| Validation | **Zod** (TS-first contracts shared by server, web, CLI, MCP; export JSON Schema where MCP requires it) |
| PWA / offline | Workbox or vite-plugin-pwa + IndexedDB draft/outbox queue |
| Domain libs | `ts-fsrs`, PDF.js, dnd-kit |
| CLI / MCP | Commander.js, MCP TypeScript SDK (stdio + remote Streamable HTTP with Origin validation) |
| Verification | Vitest (unit + API integration on temporary SQLite), Playwright (desktop + mobile), real Android/tablet PWA checks |
| Deploy | Docker Compose, Tailscale Serve, automated backup + restore drill |

```text
apps/
  web/        React PWA: shell, views, editor, offline queue, tests
  server/     Fastify API, domain modules, persistence, jobs, auth, audit
  cli/        `mementos` command-line client over the public API
  mcp/        Local stdio and remote Streamable HTTP MCP adapters
packages/
  contracts/  Zod schemas, error envelope, revision token, pagination, idempotency
  client/     Typed API client used by web, cli and mcp
  markdown/   Parse/render/sanitize, internal links, TOC, callouts, math/Mermaid
  templates/  Template schema, validation, built-in seed templates
  study/      FSRS scheduling, session generation, review history
  progression/ XP ledger rules, level curve, achievement/challenge evaluation
  ui/         Design tokens, primitive components (P5 language)
docs/         Plans, UI guides, ADRs, runbooks
deploy/       Docker Compose, backup/restore scripts, Tailscale notes
odd/tasks/    ODD feature documents (specifications for implementation work)
```

Cross-cutting module rule: routes/CLI/MCP tools are thin adapters; every write goes through a domain service that validates input, checks the expected revision, runs in a transaction with its revision/audit rows, and keeps the FTS index consistent.

## 4. Work breakdown

### Phase 0 — Foundation (before any P1 feature)

1. **Workspace bootstrap**: pnpm workspaces, tsconfig base, lint/format, Vitest config, Playwright config, `.env.example`, `pnpm dev`, `pnpm test`, `pnpm build` scripts.
2. **`packages/contracts`**: workspace, area, project, collection, note, note revision, tag, relation, attachment, template, flashcard, review log, task, event, error envelope (`code`, `message`, `fields`), pagination cursor, expected revision, idempotency key.
3. **Persistence**: SQLite connection, migration runner, initial schema, FTS5 virtual table + consistency hooks, jobs table, audit log table. Transactions around multi-row writes.
4. **Server skeleton**: Fastify app factory, `/api/v1/health`, request IDs, error mapper, auth middleware, Origin checks, loopback default.
5. **Auth (first slice)**: single-user local sign-in, server-side sessions, CSRF protection, revocable scoped agent tokens (read / write / publish) stored hashed.
6. **Web shell**: React app, `packages/ui` tokens (from `docs/ui/persona5-design-language.md`), AppShell (rail, top bar, paper content sheet, inspector), Sign-in view, API client integration.
7. **CLI skeleton**: `mementos --help`, profiles, `--json`, consistent exit codes, version.

**Exit gate:** `pnpm test` green; migration up/down works; sign-in + session works; server answers health; `packages/ui` tokens render in the shell; design language guide is the only source of visual values.

### P1 — Foundation (MVP)

Each slice ends with tests, docs/help updates where behavior is added, and a deployable increment.

| Slice | Scope | Proof / exit evidence |
|---|---|---|
| **P1.1 Notes vertical slice** | Capture titleless note into Inbox; read; edit with `expectedRevision`; revision rows on every save; optimistic conflict returns 409 with server state; search via FTS5; export single note as Markdown. | API integration tests on temp SQLite: create → edit → stale edit rejected without overwrite → search finds it → export lossless; CLI `capture/search/note read/edit` JSON output verified. |
| **P1.2 Organization** | Collections hierarchy, tags, internal links `[[Note]]`, backlinks, favorites, recent, archive/trash/restore; permanent delete requires explicit confirmation; revision history list + restore previous revision without losing later history. | Service + API tests for hierarchy moves, backlinks, restore chain, trash/restore, permanent delete guard; UI flows for archive/restore. |
| **P1.3 Templates** | Template schema (initial Markdown, required/optional typed fields, default tags, actions, capabilities, validation); built-in seeds for General, Personal, Projects, Technical, Research, Study, Meetings, Documentation; browse, create, edit, import/export. | Contract tests for template validation; seed test; import/export round-trip; create-from-template leaves required-field errors explainable. |
| **P1.4 Attachments** | Upload limits, MIME/extension validation, path traversal prevention, hashed storage with original filename, link to one or more notes, Markdown/PDF preview. | Tests for oversized/malicious uploads, traversal attempts, access checks; attachment preview works from a note. |
| **P1.5 Markdown editor & renderer** | Source, split, preview, reading modes; GFM tables/checklists/code highlighting; internal-link autocomplete; KaTeX, Mermaid, callouts, section folding, outline; sanitize rendered HTML; autosave drafts + concurrent-change warning. | XSS/sanitization tests (unsafe HTML/scripts blocked); lossless source round-trip tests; prototype and verify CodeMirror mobile editing (PRD open decision) before locking UX. |
| **P1.6 Search & command palette** | Search page and `⌘K` palette; filters (project, collection, template/type, tag, lifecycle); ranked excerpts, section identifiers, note IDs, timestamps, links; stable pagination; index rebuild; permissions respected. | FTS tests for ranking/excerpts/filters/stale-index-after-delete/restore; rebuild test; palette keyboard navigation + focus tests. |
| **P1.7 PWA & offline capture** | Installable PWA, service worker, IndexedDB local drafts/outbox, offline quick capture + share-target, sync on reconnect with idempotency keys (no duplicates), configurable cache; explicit "not full offline workspace" scope. | Playwright offline test: capture offline → reconnect → exactly one note created; idempotent retry test; Android install check documented. |
| **P1.8 Backup, restore, export** | Automated consistent SQLite + attachments backup; documented restore procedure tested on target server; full workspace export (Markdown + metadata + attachments); import Markdown. | Restore drill evidence on the Debian host path; export → fresh DB restore → notes/search/attachments match; secrets excluded from logs/search/export by default. |
| **P1.9 P5 UI views** | Implement `packages/ui` primitives and the P1 views (Today, Inbox, Notes explorer/editor/inspector, Search, Archive/Trash, Templates, Settings basics, Sign-in) with responsive desktop/tablet/mobile layouts and accessible states. | Playwright desktop/mobile flows; keyboard/focus checks; contrast per tokens; empty/loading/error/offline states present. |

**P1 exit gate (PRD §11):** capture offline, reconnect without duplication, edit and retrieve notes, restore a revision, export Markdown and restore a backup on the target server.

### P2 — Developer workspace and agent access

| Slice | Scope | Proof |
|---|---|---|
| **P2.1 Projects** | Local projects; overview, notes, issues (list + Kanban with Backlog → Ready → In Progress → Review → Done; Blocked independent), roadmap, activity, settings; priority, labels, deadlines, relationships, WIP limits. | Domain tests for status transitions, Blocked independence, WIP warning, promotion tests. |
| **P2.2 Promotion** | Promote an existing note into idea/feature/bug/task via template, keeping note ID, body and history; ticket view with structured fields. | Test: promotion keeps note identity and revision history; body not copied. |
| **P2.3 GitHub import & sync** | Connect repos; import issues; sync mapped fields; labels/milestones; import `.github/ISSUE_TEMPLATE/` YAML forms and Markdown templates, flag unsupported fields; GitHub Projects V2 via GraphQL with GitHub owning synced fields; outbound polling, retry/backoff, idempotent retries, visible sync status. | Mocked GitHub API tests: field ownership, unsupported template flags, retry no-duplicate; expired-token path. |
| **P2.4 Publication safety** | Preview rendered body; duplicate search; secret/private-path warnings; publish only explicitly selected public content after authorization; keep private notes separate; retain external IDs and sync status; dry-run for external effects. | Tests: private note text never in published payload; warning detects seeded secret pattern; unselected content not sent; idempotent republish. |
| **P2.5 CLI** | Command families `capture`, `search`, `note`, `project`, `issue publish`, plus later domain commands; JSON output, stdin, profiles, shell completions (Fish/Bash/Zsh), batch, consistent exit codes, `--dry-run`. | CLI contract tests: stable JSON, exit codes, dry-run sends nothing; completion scripts load. |
| **P2.6 MCP** | Tools `search`, `read`, `create`, `update`, `archive`, `project`, `study`, `calendar`, `github`; typed discriminated schemas, compact responses, bounded batches, idempotency keys, field selection, stable pagination; scopes read/write/publish; stdio and Streamable HTTP with Origin validation; Agent Pi skill. | MCP tests: schema validation, scope denial, revision conflict, payload bounds; Origin rejection on HTTP; skill references real tool names. |
| **P2.7 Progression foundation & ticket XP** | Append-only `xp_events` ledger (idempotency keys), derived levels/skill ranks, five attributes (Knowledge, Recall, Practice, Craft, Consistency), ticket first-Done → Craft XP by effort (S/M/L 15/30/50), Profile view (level, XP bar, attribute plates, activity ledger), disable switch in Settings. | Unit tests for XP mapping, caps, idempotency, no negative XP, no awards for time/opens/creation/agent claims; API test: ticket Done → exactly one ledger entry; Playwright Profile + disable switch; export includes ledger. |

**P2 exit gate:** promote a note into a ticket; publish approved content without leaking private notes; sync status is visible; retrieve/edit through CLI and MCP with revision protection; complete a ticket and see an idempotent XP entry and level progress.

### P3 — Knowledge & study

| Slice | Scope | Proof |
|---|---|---|
| **P3.1 Knowledge hierarchy** | Notebooks → books/chapters/concepts/references/exercises; related notes through links. | Hierarchy CRUD + link tests; views in Knowledge. |
| **P3.2 PDF reader** | PDF.js alongside notes, text extraction indexed into FTS with page references. | Test extracting text + page refs; PDF + note split works on tablet widths. |
| **P3.3 Cornell notes** | Cues/questions, notes, summary; hide answers during recall. | UI + template tests for recall hiding. |
| **P3.4 Flashcards & FSRS** | Cards from notes or manual with source refs; agent-generated cards/exercises stay drafts until reviewed; `ts-fsrs` scheduling state and review history persisted outside Markdown. | Scheduling unit tests with fixed clock; draft gate tests; source refs preserved. |
| **P3.5 Sessions** | Review, quiz, free recall, practice, focus, mixed review, exam simulation; feedback, progress history; progress by topic/notebook, never equating time with mastery. | Session generation tests; scheduling update per rating; history persistence; session summary. |
| **P3.6 Study XP, medals & level-up** | Flashcard rating → Recall XP (Again 0 / Hard 4 / Good 8 / Easy 12, first review window, interval ≥30d bonus, daily soft cap), session completion → Practice/Consistency XP, medal criteria (first 100 reviews, first ticket Done, 7 active days in 14, Easy after ≥30d interval, rank tiers), LevelUpSplash (skippable, reduced-motion-safe), Profile skills and activity ledger. | Unit tests: rating mapping, caps, idempotency, no XP for time/opens, level curve, achievement criteria; API exactly-once awards; Playwright review → XP → medal → level-up focus/Escape/reduced-motion. |

**P3 exit gate:** create source-linked cards, complete reviews, persist scheduling and study history, read a PDF beside notes, earn skill XP and unlock a medal.

### P4 — Personal planner

| Slice | Scope | Proof |
|---|---|---|
| **P4.1 Tasks & planning** | Tasks, temporary lists, daily checklists, reminders, due dates, recurring events; Today and Calendar aggregation; meeting notes linked to events, agendas, decisions, follow-ups. | Recurrence tests; aggregation tests; event ↔ note link tests. |
| **P4.2 Google Calendar** | First validate private-network-compatible OAuth (CLI PKCE + loopback candidate) without public inbound access; incremental sync tokens, polling, manual refresh, retry/backoff, visible sync state, expired token → full resync; field ownership rules. | OAuth spike evidence before implementation; mocked sync tests for expired token/retry; sync status UI. |
| **P4.3 Opt-in challenges & task XP** | Opt-in daily/weekly challenge templates (clear 30 due cards, finish 3 sessions, ship 2 tickets) or user-authored goals, weekly XP cap (+100), dismiss/hide, no failure penalty; task completion XP to Consistency/Craft; no streak punishment. | Unit tests: challenge caps, no penalty on skip, disable switch hides challenges; Playwright dismiss/opt-in and zero-XP assertions for time spent. |

**P4 exit gate:** link meeting notes and tasks, display deadlines, sync events over the private deployment and recover from sync errors, run an opt-in challenge with no penalty.

### P5 — Advanced (only after P1–P4 proof)

Interactive cells with explicit per-block enable, inline results/errors, cancellation, bounded execution (Pyodide, JS sandbox, isolated HTML/CSS preview, SQLite WASM), isolation from credentials/storage/private data, network/time/resource limits, never treating a Web Worker as a security boundary; no shell/compiled Rust/server programs. Semantic retrieval is deferred until lexical retrieval is measured against real usage (SEARCH-05). Automation and advanced offline follow separate design notes.

## 5. Cross-cutting workstreams

- **Design system**: `docs/ui/persona5-design-language.md` → `packages/ui` tokens + primitives → view implementations. Every view ships with desktop, tablet and mobile layouts plus empty/loading/error/offline states.
- **Security & privacy**: Markdown sanitization, upload validation, path-traversal guards, hashed credentials, token scopes, Origin validation, audit log for agent writes and external actions, secrets excluded from logs/search/exports, loopback binding.
- **Accessibility**: semantic landmarks, keyboard paths, visible focus per tokens, AA contrast pairings, 44px target sizes, reduced-motion support; verified in Playwright and keyboard checks.
- **Data safety**: optimistic revisions on every write, preserve both sides of a conflict, transactions for related state, automated backup + documented restore drill, idempotency for retries and external effects.
- **Progression & motivation**: append-only ledger, tested XP rules, opt-in challenges, disable switch, no leaderboards; evaluate against real usage before expanding.
- **Audio & sensory**: opt-in background music with bundled verified CC0/original tracks and credits, floating toggle + `M` keybinding, default off, tab-hidden pause, no remote audio requests.
- **Documentation**: each feature updates CLI help, docs and UI copy; open technical decisions get an ADR under `docs/`.

## 6. First implementation slice (kickoff order)

After the human reviews the Persona 5 design direction, implement the PRD §16 vertical slice:

1. Bootstrap the pnpm workspace, TypeScript config, Vitest and Playwright, and the `apps/web`, `apps/server` skeletons.
2. `packages/contracts`: Note, NoteRevision, error envelope, expected-revision token, idempotency key.
3. Server: SQLite + Drizzle migration for notes/revisions/FTS5/audit; notes domain service (capture, read, update with revision check, restore revision, export); session auth.
4. CLI: `mementos capture`, `search`, `note read/create/edit` with `--json`.
5. Web: Sign-in, Inbox capture, Notes explorer, Markdown editor (source + preview), Search, note export — using `packages/ui` P5 primitives.
6. Tests: unit (revision rules, FTS query building), API integration on temporary SQLite (conflict, search index consistency), Playwright happy path desktop + mobile.
7. Backup/restore script + drill.

**Slice gate (PRD §16):** authenticate → capture Markdown → persist revision → search → reopen/edit (stale write rejected) → export → restore backup.

## 7. Decisions to settle early

| Open item (PRD §14) | Proposed default for kickoff | Validation |
|---|---|---|
| Validation library | Zod in `packages/contracts`; JSON Schema export for MCP | Shared schemas compile for server, web, CLI, MCP |
| Auth model | Single-user local credential + sessions; revocable scoped agent tokens; Tailscale Serve for HTTPS | Sign-in, logout, token revoke tests; bind only to loopback |
| Note storage | `notes.markdown` canonical text; immutable `note_revisions` rows; capability tables keyed by note ID | Lossless export round-trip test |
| Revision conflicts | 409 with server revision; client offers keep-both (new note) or explicit choice; never silent overwrite | Integration + UI tests |
| Offline queue | IndexedDB outbox with client-generated ULID + idempotency key; server dedupes | Offline capture + reconnect Playwright test |
| Reminder delivery | In-app + best-effort Notification API; document platform limits; no promise of background push | Documented per-platform behavior |
| Mobile editing | Prototype CodeMirror 6 on small widths before locking the editor UX | Manual/prototype evidence |
| Test commands | `pnpm test` (Vitest), `pnpm test:e2e` (Playwright), package filters for focused runs | Scripts exist in root `package.json` |
| Progression model | Append-only `xp_events` ledger with derived levels; five skill attributes; XP only from canonical events; daily soft caps; opt-in challenges; disable switch | Unit + API integration tests; no time/open/create XP; idempotent awards |
| Background audio | Bundled local original/CC0 tracks with credits; floating toggle + `M`; default off; pause when tab hidden | Licence record per file, toggle/persistence tests, no network audio requests |

## 8. Verification gates

- **Per slice**: focused unit tests for changed rules; API integration tests on temporary SQLite with mocked external APIs; Playwright for changed desktop/mobile flows; docs/help updated when commands, options or messages change.
- **Security suite**: Markdown XSS, malicious uploads, traversal, permissions, Origin validation, agent scope denial, secret exclusion from search/export.
- **Data integrity**: migration up/down, backup/restore on the target server, revision conflict preservation, idempotent retries (no duplicate notes or issues).
- **PWA**: install and offline capture checked on actual target Android and tablet browsers.
- **Progression suite**: XP rules, caps, idempotency, no-award cases, level curve, achievement criteria, challenge limit, disable switch; exactly-once awards for ticket Done and session completion; Profile/level-up/challenge Playwright checks.
- **Audio checks**: default muted, toggle button + `M` key (ignored in inputs/modifiers), persistence, hidden-tab pause, no network audio requests, credits shown, verified licences recorded.
- **Success indicators** (targets set after baseline): capture completion time, search relevance/latency, offline recovery, silent-loss count (must be zero), backup restore success, agent payload size/turns, publication/sync reliability, server CPU/RAM under representative workload.

## 9. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Busy P5 visual language hurts long-form editing or accessibility | "Loud chrome, calm content" rule; contrast tokens; level editor surface; Playwright + accessibility checks each UI slice |
| CodeMirror mobile editing / live preview is awkward | Prototype early in P1.5 before committing the interaction design |
| FTS index drifts after edits/restores/deletes | Index updates inside the same transaction + rebuild endpoint + consistency tests |
| GitHub field ownership or template drift causes data conflicts | Document ownership per field; flag unsupported issue-form fields; dry-run + idempotent retries |
| Google OAuth on private network fails | Validate PKCE loopback flow in a spike before building sync |
| Reminder delivery unreliable on PWAs | Best-effort notifications; in-app agenda is the source of truth; document limits |
| Backup exists but restore is untested | Restore drill is part of P1 exit gate |
| Scope creep toward Notion-style databases / AI features | PRD §13 non-goals enforced at slice review; semantic retrieval deferred (SEARCH-05) |
| Gamification backfires (XP farming, quantity over quality, guilt) | Research-grounded rules: no XP for time/opens/creation, quality-weighted awards, caps + idempotency, opt-in challenges, no leaderboards/penalties, disable switch, calibration with real usage |
| Background music licensing or autoplay surprises | Record licence/credit per bundled track; original or CC0/CC-BY only; default off; toggle + `M`; no autoplay with sound; no remote audio |

## 10. Working agreements

- Work flows through ODD slices: one reviewable work unit (~400 authored changed lines) with tests and docs alongside behavior; Conventional Commit messages on the feature branch.
- Every write API and CLI/MCP action validates input at the boundary and checks the expected revision.
- External effects support dry-run; publishing and merges stay human decisions.
- The design language document is the single source of visual values; new components are added to `packages/ui` only with a real view that needs them.
- Progression XP is minted only through canonical events (no time/open/create XP, no negative XP, no agent self-claims). Any audio binary needs a recorded licence/credit entry before commit.

## 11. Next steps

1. Human reviews the `mementos-p5` artboards on the design canvas and picks or tunes a direction (design language, desktop shell, mobile Today + quick access, views atlas).
2. Start `P1.1` (the kickoff vertical slice) as the first tracked feature document under `odd/tasks/`, seeding `packages/ui` tokens from the approved design.
