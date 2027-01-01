---
title: Authentication and authorization
owner: mementos
sources: [packages/domain/src/auth.ts, apps/server/src/app.ts]
verified: 0000000
status: current
---
- One local user; bootstrap allowed only while `users` is empty.
- Password: scrypt with per-user salt, verified with `timingSafeEqual`.
- Sessions: random 32-byte token in HttpOnly `SameSite=Lax` cookie; stored as SHA-256 hash; 30-day TTL; revocable.
- CSRF: session mutations require `x-csrf-token` equal to the session's token.
- Agent tokens: `mmt_<prefix>_<secret>`, stored as SHA-256 hash, scopes `read|write|publish`, revocable, last-used timestamp updated, agent writes audited (`audit_log`).
- Integration credentials (GitHub/Google tokens) live server-side in `integration_connections.config` and are never returned by API responses.

- **Dev auth (`MEMENTOS_DEV_AUTH=1`)**: opt-in local test mode. Creates the `tester` user and a deterministic `dev-agent` token (read/write/publish), and exposes `/auth/dev-login` plus auto-login in the web app. Refuses to start under `NODE_ENV=production` and must never be enabled on shared or exposed hosts; it bypasses credential entry and is only for loopback testing.