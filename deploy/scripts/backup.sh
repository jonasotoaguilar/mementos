#!/usr/bin/env bash
# Consistent SQLite + attachments backup via the server backup CLI.
# Usage: deploy/scripts/backup.sh [backup-root]   (default: ./backups)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP_ROOT="${1:-$ROOT/backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="$BACKUP_ROOT/$STAMP"
mkdir -p "$TARGET"
cd "$ROOT"
MEMENTOS_DB="${MEMENTOS_DB:-$ROOT/.mementos/mementos.db}" \
MEMENTOS_UPLOADS="${MEMENTOS_UPLOADS:-$ROOT/.mementos/uploads}" \
  pnpm --filter @mementos/server backup backup "$TARGET"
echo "Backup written to $TARGET"
