---
title: Local setup
owner: mementos
sources: [package.json, deploy/env.example]
verified: 0000000
status: current
---
```sh
pnpm install
pnpm dev            # API on 127.0.0.1:8787 (MEMENTOS_DB, MEMENTOS_UPLOADS)
pnpm dev:web        # Vite dev server proxying /api to 8787
pnpm test           # Vitest workspace
pnpm typecheck
pnpm --filter @mementos/web build   # built into apps/web/dist, served by the API
```
First run: open the web app and create the local account (or `POST /api/v1/auth/bootstrap`). CLI: `pnpm mementos --help`; create an agent token in Settings and set `MEMENTOS_URL` + `MEMENTOS_TOKEN`.
