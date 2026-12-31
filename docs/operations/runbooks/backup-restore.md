---
title: Backup and restore runbook
owner: mementos
sources: [packages/domain/src/backup.ts, apps/server/src/backup-cli.ts, deploy/scripts/backup.sh, deploy/scripts/restore.sh]
verified: 0000000
status: current
---
1. Backup: `deploy/scripts/backup.sh [backup-root]` → `<root>/<UTC stamp>/{mementos.db, uploads/, backup-manifest.json}`. The database is copied consistently with SQLite `VACUUM INTO`.
2. Verify: `pnpm --filter @mementos/server backup verify <dir>` → runs `PRAGMA integrity_check`.
3. Restore: `deploy/scripts/restore.sh <dir> [target-db] [target-uploads]` copies the verified database and uploads.
4. Drill: restore into a temp path, start the server against it and sign in; workspace export/import (`GET /export`, `POST /import`) is covered by `apps/server/test/api.test.ts`.
