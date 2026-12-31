# Mementos — architecture docs map

Mementos is a private, self-hosted, Markdown-first, agent-native personal workspace (`PRD.md`). This folder is the architecture documentation set.

Run locally: `pnpm install && pnpm dev` (server on 127.0.0.1:8787) and `pnpm dev:web` (Vite on 5173). Tests: `pnpm test`, `pnpm typecheck`. Docs check: `pnpm docs:check`.

## Map
- [Glossary](./glossary.md)
- [C4 context](./architecture/c4-context.md) · [C4 containers](./architecture/c4-containers.md) · [Deployment](./architecture/deployment.md) · [NFRs](./architecture/nfr.md)
- [ADRs](./adr/): [0001 monolith](./adr/0001-modular-monolith.md) · [0002 sqlite driver](./adr/0002-sqlite-node-builtin.md) · [0003 local auth](./adr/0003-local-session-auth.md) · [0004 web shell](./adr/0004-vite-spa-web-shell.md) · [0005 progression rules](./adr/0005-progression-ledger-rules.md)
- [HTTP API](./api/http-api.md)
- [Security: auth](./security/auth.md) · [threat model](./security/threat-model.md)
- [Operations: local setup](./operations/local-setup.md) · [CI](./operations/ci.md) · [Security checks](./operations/security-checks.md) · [PWA](./operations/pwa.md) · [config](./operations/config.md) · [deploy & rollback](./operations/deploy-and-rollback.md) · [backup/restore runbook](./operations/runbooks/backup-restore.md)
- [Retrieval evaluation](./architecture/retrieval-evaluation.md) · [Reminders](./operations/reminders.md)
- Features: [cells](./features/cells/README.md) · [notes](./features/notes/README.md) · [projects](./features/projects/README.md) · [study](./features/study/README.md) · [planning](./features/planning/README.md) · [progression](./features/progression/README.md)
- Design docs: `docs/ui/` · `docs/implementation-plan.md`
- Formal specs: `specs/formal/*.qnt` (revisions, sync, jobs, github) · `bash scripts/specs-check.sh`
