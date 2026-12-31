---
title: Deploy and rollback
owner: mementos
sources: [deploy/docker-compose.yml, deploy/tailscale-serve.md, deploy/scripts/backup.sh]
verified: 0000000
status: current
---
Deploy: `docker compose -f deploy/docker-compose.yml up -d --build` then `tailscale serve --bg --https=443 http://127.0.0.1:8787` (tailnet only). Health: `GET /api/v1/health`.
Rollback: take a backup before upgrades (`deploy/scripts/backup.sh`), stop the container, run `deploy/scripts/restore.sh <backup-dir> <db> <uploads>` if a migration regressed, then restart the previous image. Tests cover `migrateDown`/migrate helpers in `packages/domain/src/db.ts`.

Before building the container/web bundle run `pnpm --filter @mementos/web build` (it vendors Pyodide into `apps/web/public/pyodide` for Python cells; the folder is generated and gitignored). Static serving needs CORS headers on `/pyodide/` (configured in `apps/server/src/app.ts`).

## Automated backup timer
Install `deploy/systemd/mementos-backup.service` and `deploy/systemd/mementos-backup.timer` (daily, persistent) alongside `deploy/systemd/mementos.service`; backups land in `/var/backups/mementos/<UTC stamp>/`. Retain according to your media policy and run the restore runbook periodically.
