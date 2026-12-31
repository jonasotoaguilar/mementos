---
title: Configuration
owner: mementos
sources: [deploy/env.example, apps/server/src/app.ts, packages/domain/src/context.ts]
verified: 0000000
status: current
---
Variables (names only; values belong to the environment, never the repo): `HOST`, `PORT`, `MEMENTOS_DB`, `MEMENTOS_UPLOADS`, `MEMENTOS_URL`, `MEMENTOS_TOKEN`, `GITHUB_TOKEN`, `MEMENTOS_MCP_ORIGINS`, `MCP_HOST`, `MCP_PORT`, `MEMENTOS_SCOPES`, `COOKIE_SECURE`, `LOG_LEVEL`. See `deploy/env.example`. Open question: encrypted-at-rest integration tokens (TBD owner: security).
