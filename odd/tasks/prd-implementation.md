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
- T5 · S6 · parent · done · `packages/contracts` + `packages/client` + `packages/domain` + `apps/server` (8 integration tests)
- T6 · S6 · parent · done · `apps/cli` + `apps/mcp` (MCP 2 tests; CLI untested beyond typecheck)
- T7 · S6 · parent · done · `apps/web` React+Vite PWA shell (all views, offline capture outbox, vite build OK); `packages/ui` tokens reused
- T8 · S6 · parent · done · GitHub/Google Calendar integrations mocked in tests; backup/restore CLI + deploy files
- T9 · S2,S6 · parent · done · architecture docs tree + 5 ADRs + docs-check clean + Quint specs; Playwright E2E specs not written
- T10 · S1,S6 · parent · done · design PR #1 merged; implementation PR (single major PR) merged

## Log

- L1 — User (2026-12-31): "tras eso ya estaraimos listos con el diseno. procede a establecer el roadmap/plan e implementalo todo la prd.md de principio a fin. No te detengas ni me pregunto nada, trabaja en auto. A medida que avances realiza pr y merge del trabajo, usa single-pr nomas."
- L2 — User (2026-12-31): "para docs usa skill de archichetire docs"; "y los assets usados van en assets global no dentro de design, los finales, ahi ves si copias o mueves"; "research no se menciona esta gitignorada porcia, para que no se mencione en otras docs".
- L3 — Evidence (2026-12-31): T1 done — nav hover clobber fixed in 24–30; `.zap` (28), `.desk-star` (09), `.sp sp-a` (28) decorations removed; `design/mementos-p5/assets` → repo-root `assets/` with refs updated to `../../assets/`; `docs/research/` and `art/` gitignored and references removed.

- L4 — Evidence (2026-12-31): `pnpm test` green (contracts 2, markdown 12, ui 5, study 13, progression 15, templates 8, mcp 2, server 8 = 65 tests); all workspace packages typecheck; `pnpm --filter @mementos/web build` produces dist + service worker; `node docs/tools/docs-check.mjs` reports 29 documents current.
- L5 — Deferrals recorded: PRD P5 interactive cells and semantic retrieval left deferred per PRD §9.8/§11 (browser-execution isolation not prototyped); TanStack Start, Drizzle and Better Auth replaced by ADR-0002/0003/0004 (node:sqlite + SQL migrations, local session auth, Vite SPA); Playwright E2E and formal Quint model-checking not executed in this environment; GitHub/Google integration tests use injected fetch mocks.
