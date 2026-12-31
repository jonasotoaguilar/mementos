---
title: 0003 Local session auth with scoped agent tokens
owner: mementos
sources: [packages/domain/src/auth.ts, apps/server/src/app.ts]
verified: 0000000
status: accepted
---
## Context
PRD requires authentication separate from network access, CSRF protection, and revocable scoped agent tokens shared by web, CLI and MCP.

## Decision
Single local user bootstrapped via `POST /api/v1/auth/bootstrap`; passwords hashed with scrypt; server-side sessions referenced by a random cookie token stored as SHA-256; CSRF token required on session mutations; agent tokens `mmt_<prefix>_<secret>` stored hashed with scopes `read|write|publish`, verified on each request and audited.

## Alternatives considered
- Better Auth: richer feature set (OAuth, 2FA) not required for single-user loopback deployment; adds adapter surface. Can replace `AuthService` later behind the same HTTP contract.
- Network-only trust: rejected (PRD explicitly separates app auth).

## Consequences
Good: small, testable, no external identity dependency. Bad: password reset/2FA/OAuth must be built if later needed.
