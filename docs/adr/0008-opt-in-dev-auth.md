---
title: 0008 Opt-in local dev auth with auto-login and demo seed
owner: mementos
sources: [packages/domain/src/auth.ts, packages/domain/src/seed.ts, apps/server/src/app.ts, apps/web/src/App.tsx]
verified: 0000000
status: accepted
---
## Context
Manual testing, Playwright E2E and agent/CLI/MCP sessions need to reach a usable workspace quickly without password choreography, while production must keep requiring a real local account and explicit agent tokens.

## Decision
Add an explicit opt-in `MEMENTOS_DEV_AUTH=1` mode (plus `MEMENTOS_SEED_DEMO=1` for idempotent demo data):
- The server ensures a `tester` user (`tester` / `mementos-dev-password`) and a deterministic `dev-agent` agent token (read/write/publish, override via `MEMENTOS_DEV_TOKEN`), logged once at startup.
- `GET /api/v1/auth/config` reports `devAuth`; `POST|GET /api/v1/auth/dev-login` returns a normal session for `tester` when enabled (404 otherwise). The web app auto-logs in on load when `devAuth` is true.
- The mode refuses to start when combined with `NODE_ENV=production`; it binds loopback like the normal server and never runs unless the env flag is set. E2E sets it only for its throwaway server; normal auth flows and tests remain unchanged.

## Alternatives considered
- Always-on test user or default password: unacceptable in production.
- Fixed header bypass token: less realistic than a real session + scoped agent token path; we reuse the same auth code.

## Consequences
Good: one-command demo, faster E2E, agents/CLI/MCP can use the printed dev token; production behavior and security model unchanged. Bad: operators must avoid enabling the flag on shared hosts (documented in local-setup/config/auth docs and enforced against NODE_ENV=production).
