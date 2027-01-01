---
title: Configuration
owner: mementos
sources: [deploy/env.example, apps/server/src/app.ts, packages/domain/src/context.ts]
verified: 0000000
status: current
---
Variables (names only; values belong to the environment, never the repo): `HOST`, `PORT`, `MEMENTOS_DB`, `MEMENTOS_UPLOADS`, `MEMENTOS_WEB_DIST`, `MEMENTOS_URL`, `MEMENTOS_TOKEN`, `GITHUB_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MEMENTOS_MCP_ORIGINS`, `MCP_HOST`, `MCP_PORT`, `MEMENTOS_SCOPES`, `COOKIE_SECURE`, `LOG_LEVEL`, `MEMENTOS_DEV_AUTH` (opt-in test auto-login; forbidden with NODE_ENV=production), `MEMENTOS_DEV_TOKEN`, `MEMENTOS_SEED_DEMO`, `MEMENTOS_SYNC_INTERVAL_MS` (outbound polling interval in ms, default 900000, 0 disables). See `deploy/env.example`. Open question: encrypted-at-rest integration tokens (TBD owner: security).
