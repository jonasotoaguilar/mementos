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

## Dev / test bootstrap mode (auto-login + demo seed)

For local testing, automated tests and agents, start the server with `MEMENTOS_DEV_AUTH=1`:

```sh
pnpm dev:demo    # MEMENTOS_DEV_AUTH=1 MEMENTOS_SEED_DEMO=1 pnpm --filter @mementos/server dev
```

What it does:
- Creates/ensures the local test user `tester` (password `mementos-dev-password`, display name "Test User") and a local agent token `dev-agent` with scopes `read, write, publish`. The token is printed once at startup (override with `MEMENTOS_DEV_TOKEN`); the default is the documented local constant `mmt_dev_0123456789abcdef0123456789abcdef`.
- Exposes `GET /api/v1/auth/config` (`{devAuth, userExists}`) and `POST|GET /api/v1/auth/dev-login` (sets a normal session cookie for `tester`). The web app calls `/auth/config` → `/auth/dev-login` automatically on load, so opening the app lands signed in as the test user with no password prompt.
- `MEMENTOS_SEED_DEMO=1` seeds idempotent demo content once (project `DEMO` with tickets, welcome/cells/Cornell/meeting notes, an inbox capture, notebook "Algorithms" with due cards and a draft card, today's tasks/reminder/event). Use `pnpm seed:demo` to seed an existing data directory manually.
- Safety: dev auth is opt-in only, binds loopback like the normal server, and refuses to start when `MEMENTOS_DEV_AUTH=1` together with `NODE_ENV=production`. Never enable it on a public or shared deployment; it grants full read/write/publish access without credentials.

Normal auth is unchanged: without `MEMENTOS_DEV_AUTH`, `/auth/dev-login` returns 404 and the sign-in screen requires the local account created with "First run? Create account".
