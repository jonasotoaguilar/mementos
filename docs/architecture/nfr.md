---
title: Non-functional requirements
owner: mementos
sources: [PRD.md, apps/server/src/app.ts, deploy/docker-compose.yml]
verified: 0000000
status: current
---
- Privacy/access: loopback binding, Tailscale Serve only, local session auth plus scoped agent tokens (`security/auth.md`).
- Data safety: optimistic revisions on notes, tickets, cards, tasks and events; conflict returns 409 with `current` state; transactions via `packages/domain/src/db.ts`.
- Backup: consistent `VACUUM INTO` backup plus uploads copy (`packages/domain/src/backup.ts`); restore verified with `PRAGMA integrity_check`.
- Performance budgets, retention and SLOs: TBD (owner: product).
- Accessibility: visible `:focus-visible` rings, 44px targets, `prefers-reduced-motion` handling in `apps/web/src/styles.css`.
