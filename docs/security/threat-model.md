---
title: Threat model
owner: mementos
sources: [apps/server/src/app.ts, packages/domain/src/attachments.ts, packages/markdown/src/index.ts, packages/domain/src/integrations.ts]
verified: 0000000
status: current
---
| Threat | Control | Source |
|---|---|---|
| Unauthenticated access | Session or agent token required on all `/api/v1` except health/login/bootstrap | `apps/server/src/app.ts` guards |
| CSRF on session writes | `x-csrf-token` header check | `guard()` |
| Agent privilege escalation | Token scopes per method; publish scope required for publish/GitHub; token management is session-only | `guard()`, `/auth/tokens` |
| Markdown XSS | rehype-sanitize with allowlisted classes/tags; raw HTML stripped | `packages/markdown/src/index.ts` |
| Malicious uploads / traversal | Extension allowlist, 25MB limit, filename `..`/slash rejection, hashed storage paths | `packages/domain/src/attachments.ts` |
| Publishing secrets | Publication requires explicit public body; secret/private-path scan blocks; duplicates warned; dry-run supported | `packages/domain/src/integrations.ts` |
| Credential leakage in logs/exports | Tokens hashed; integration config never serialized in API responses; no secrets in logs | `auth.ts`, `integrations.ts` |
| Interactive cell escape / network | Opaque-origin `iframe sandbox=allow-scripts` with strict CSP (`connect-src 'none'` except self-hosted Python runtime origin), parent-enforced timeout, cancellation destroys iframe, output capped; no shell/server execution | `apps/web/src/cells.ts` |
| Data loss on conflict | Optimistic `expectedRevision`; 409 with `current`; transactional writes; backups | `notes.ts`, `backup.ts` |
