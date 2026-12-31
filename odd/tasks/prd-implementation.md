# Mementos PRD end-to-end implementation

Objective: implement `PRD.md` (v0.2) end to end (P1–P5) as a TypeScript modular monolith, with roadmap/plan, docs, tests, and merged PRs (one open PR at a time).
Branch: `feat/p1-foundation-mvp` → PR → merge, then P2, P3, P4, P5 branches each as a single PR.
Runner: `pnpm test` (Vitest), `pnpm typecheck`, `pnpm test:e2e` (Playwright).

## Specs

- **S1 — Finish design and start full implementation autonomously.** User: "tras eso ya estaraimos listos con el diseno. procede a establecer el roadmap/plan e implementalo todo la prd.md de principio a fin. No te detengas ni me pregustes nada, trabaja en auto. A medida que avances realiza pr y merge del trabajo, usa single-pr nomas."
  Check: roadmap/plan documented; every PRD phase P1–P5 implemented with runnable proof from PRD §11 exit gates; PRs opened and merged sequentially, never stacked (single open PR at a time).
- **S2 — Architecture docs with the architecture-docs skill.** User: "para docs usa skill de archichetire docs"
  Check: `docs/` follows the architecture-docs structure (README map, glossary, architecture/, adr/, security/, operations/, api/, features/), front matter present, Mermaid only, `docs-check.mjs` passes.
- **S3 — Global assets folder.** User: "y los assets usados van en assets global no dentro de design, los finales, ahi ves si copias o mueves"
  Check: final assets live in repo-root `assets/`; no asset references inside `design/`; artboards reference `../../assets/`.
- **S4 — Research docs untracked and unreferenced.** User: "research no se menciona esta gitignorada porcia, para que no se mencione en otras docs"
  Check: `docs/research/` and `art/` are gitignored; no tracked doc mentions `docs/research`.
- **S5 — Design fixes.** User: "corrige eso de las navbar y revisa si hay otro mal des design" and "igual ese icono o asset esta mal, tapa las cards/texto, sacalo o tiraculo de fondo y revisa que no pase en otras"
  Check: nav current-item hover keeps the focus circle in place; no decorative asset overlaps card text in any artboard.
- **S6 — PRD conformance.** PRD requirements NOTE-01..06, EDIT-01..05, templates §6.3, PROJ-01..05, GH-01..05, KNOW-01..02, STUDY-01..07, PLAN-01..04, CAL-01..03, CELL-01..05, PROG-01..09, SEARCH-01..05, API/CLI/MCP §8, UX-NAV-01..05, UX-VIEW-01..06, §10 deployment/security/offline, §11 gates, §12 tests/formal.
  Check: each requirement family has code + tests or an ADR-documented deferral (P5 candidates allowed by PRD §9.8).

## Tasks

- T1 · S5,S3,S4,S2 · parent · done · design fixes, asset move, research untracked, docs skill loaded
- T2 · S1,S6 · parent · done · roadmap/plan (`odd/tasks/prd-implementation.md`, `docs/`), workspace bootstrap & foundation
- T3 · S6 · worker · done · `packages/markdown` + `packages/templates` (20 tests)
- T4 · S6 · worker · done · `packages/study` + `packages/progression` (28 tests)
- T5 · S6 · parent · done · `packages/contracts` + `packages/client` + `packages/domain` + `apps/server` (18 integration tests)
- T6 · S6 · parent · done · `apps/cli` + `apps/mcp` (MCP 5 tests via in-memory transport; CLI 3 integration tests spawning real commands against the API)
- T7 · S6 · parent · done · `apps/web` React+Vite PWA shell (all views: Today/Inbox/Notes editor with CodeMirror+preview+revisions+attachments/outline, Search, Templates, Projects tabs+board/backlog/roadmap/ticket with dnd-kit and publish safety, Knowledge with notebooks+PDF.js, Study 7 mode plates + sessions, Calendar month grid/filter, Profile dossier, Workspace, Settings, mobile hub nav + FAB, interactive cells, audio toggle, level-up splash, offline outbox, share target); `packages/ui` expanded with Button/Pill/Plate/Field/Sheet/ProgressBar/LevelUpSplash
- T8 · S6 · parent · done · GitHub REST import/sync + Projects V2 GraphQL + issue templates; Google Calendar incremental sync + PKCE OAuth; backup/restore verified with integrity check; deploy files
- T9 · S2,S6 · parent · done · architecture docs tree + 7 ADRs + retrieval evaluation + docs-check clean; Quint specs typechecked and model-checked; Playwright E2E (9 tests incl axe accessibility, mobile, offline, cells isolation, Python runtime, visual snapshots) passing
- T10 · S1,S6 · parent · done · design PR #1 merged; P1 PR #3 merged; completion PR (this branch) single PR merged

## Log

- L1 — User (2026-12-31): "tras eso ya estaraimos listos con el diseno. procede a establecer el roadmap/plan e implementalo todo la prd.md de principio a fin. No te detengas ni me pregunto nada, trabaja en auto. A medida que avances realiza pr y merge del trabajo, usa single-pr nomas."
- L2 — User (2026-12-31): "para docs usa skill de archichetire docs"; "y los assets usados van en assets global no dentro de design, los finales, ahi ves si copias o mueves"; "research no se menciona esta gitignorada porcia, para que no se mencione en otras docs".
- L3 — Evidence (2026-12-31): T1 done — nav hover clobber fixed in 24–30; `.zap` (28), `.desk-star` (09), `.sp sp-a` (28) decorations removed; `design/mementos-p5/assets` → repo-root `assets/` with refs updated to `../../assets/`; `docs/research/` and `art/` gitignored and references removed.

- L4 — Evidence (2026-12-31): `pnpm test` green (contracts 2, markdown 12, ui 5, study 13, progression 15, templates 8, mcp 2, server 8 = 65 tests); all workspace packages typecheck; `pnpm --filter @mementos/web build` produces dist + service worker; `node docs/tools/docs-check.mjs` reports 29 documents current.
- L5 — Deferrals recorded: PRD P5 interactive cells and semantic retrieval left deferred per PRD §9.8/§11 (browser-execution isolation not prototyped); TanStack Start, Drizzle and Better Auth replaced by ADR-0002/0003/0004 (node:sqlite + SQL migrations, local session auth, Vite SPA); Playwright E2E and formal Quint model-checking not executed in this environment; GitHub/Google integration tests use injected fetch mocks.

- L6 — Completion evidence (2026-12-31): interactive cells (JS/HTML/SQLite WASM/self-hosted Pyodide) in sandboxed opaque-origin iframes with CSP, timeout, cancel, output caps — covered by web unit tests + 2 E2E tests + ADR 0006; original procedural WebAudio loop toggle/M/persist/pause-on-hidden + ADR 0007; knowledge milestones (notebook complete, verified source), consistency-return XP, recurring task occurrence spawn, level-up splash; GitHub issue templates/flags, Projects V2 GraphQL sync, Google PKCE OAuth URL + exchange; SEARCH-05 lexical benchmark + evaluation doc; Quint specs model-checked (4 specs, 5 invariants, no violation); CLI integration tests; MCP in-memory protocol tests; Playwright E2E 9/9 passing (desktop, mobile, offline sync exactly-once, cells isolation/timeout/cancel/CSP, Python runtime, PWA manifest+SW, visual snapshots) and axe accessibility audit clean on core views; Vitest 95 tests passing across 10 packages; all packages typecheck; web build OK; docs-check 34 documents current.
- L7 — Remaining PRD-scoped deferrals after evaluation: embeddings/semantic retrieval remain deferred by PRD SEARCH-05 until real-usage relevance gaps are measured (evaluated in docs/architecture/retrieval-evaluation.md); typo tolerance (spellfix1) evaluated, not bundled; advanced P5 automation/local-first sync follow separate design notes per PRD §9.8/§11.

- L8 — Completion pass 2 (2026-12-31): remaining PRD details implemented — mobile Notes FAB speed-dial (closed red plus → open ink X, six actions in PRD order, Escape focus restore, Notes page only); UX-VIEW-06 motion rules (140ms hover lift/scale/shadow + press scale-down, disabled under reduced-motion) across web + ui controls; preview section folding (h2/h3 fold toggles, aria-expanded); Cornell Recall mode hiding answers per cue; custom template Edit dialog (PATCH); privacy toggle disabling local drafts + offline outbox (`mementos:cache`); calendar event Linked note + Push to Google Calendar (POST /events/:id/google-push, migration v3 google_event_id/google_synced_at, dry-run, POST→PATCH); outbound polling scheduler (`syncTick` + `MEMENTOS_SYNC_INTERVAL_MS`); MCP read section extraction; CLI variadic note ops + `capture --batch`; MSW-based external API test; CI + security workflows (gitleaks/OSV/Trivy/actionlint/hadolint, actionlint+hadolint validated locally), Renovate config, systemd backup timer, PWA/CI/security docs, real 192px PWA icon, oxlint + oxfmt scripts and formatting.
- L9 — Verification (2026-12-31): lint exit 0; format:check exit 0; pnpm typecheck clean (12 projects); Vitest 104 tests across 10 packages (contracts 2, markdown 12, ui 11, study 13, progression 15, templates 8, web 12, server 21, mcp 6, cli 4); Playwright E2E 14/14 (incl. motion reduced-motion check, folding, Cornell, template edit, cache toggle, calendar push, axe accessibility, visual snapshots, Python cell, offline exactly-once); web build OK; docs-check 37 docs current; Quint specs verified.
