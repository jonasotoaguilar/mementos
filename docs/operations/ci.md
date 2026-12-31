---
title: Continuous integration
owner: mementos
sources: [.github/workflows/ci.yml, package.json, scripts/specs-check.sh, scripts/eval-retrieval.mjs]
verified: 0000000
status: current
---
`.github/workflows/ci.yml` runs on pushes to `main` and every pull request:
1. Node 22 + pnpm 10 install (`--frozen-lockfile`).
2. `pnpm lint` (oxlint), `pnpm format:check` (oxfmt) and `pnpm typecheck` (all workspace packages).
3. `pnpm test` (Vitest suites: contracts, markdown, templates, study, progression, ui, web, server, cli, mcp).
4. `pnpm --filter @mementos/web build` (vendors Pyodide, builds PWA + service worker).
5. `node docs/tools/docs-check.mjs` (architecture docs staleness/front matter/Mermaid).
6. `bash scripts/specs-check.sh` (Quint typecheck + model checking).
7. `node scripts/eval-retrieval.mjs` (retrieval benchmark runs, output uploaded as artifact only on failure logs).
8. Playwright Chromium install + `pnpm exec playwright test` (E2E, mobile, offline, cells, Python runtime, PWA, axe accessibility, visual snapshots); failure artifacts uploaded.
