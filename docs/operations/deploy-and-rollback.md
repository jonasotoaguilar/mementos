---
title: Deploy and rollback
owner: mementos
sources: [deploy/docker-compose.yml, deploy/tailscale-serve.md, deploy/scripts/backup.sh]
verified: 0000000
status: current
---
Deploy: `docker compose -f deploy/docker-compose.yml up -d --build` then `tailscale serve --bg --https=443 http://127.0.0.1:8787` (tailnet only). Health: `GET /api/v1/health`.
Rollback: take a backup before upgrades (`deploy/scripts/backup.sh`), stop the container, run `deploy/scripts/restore.sh <backup-dir> <db> <uploads>` if a migration regressed, then restart the previous image. Tests cover `migrateDown`/migrate helpers in `packages/domain/src/db.ts`.
