#!/usr/bin/env bash
# Verify and restore a backup directory into a target SQLite path + uploads dir.
# Usage: deploy/scripts/restore.sh <backup-dir> [target-db] [target-uploads]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BACKUP_DIR="${1:?backup directory required}"
TARGET_DB="${2:-$ROOT/.mementos/mementos.db}"
TARGET_UPLOADS="${3:-$ROOT/.mementos/uploads}"
cd "$ROOT"
pnpm --filter @mementos/server backup restore "$BACKUP_DIR" "$TARGET_DB" "$TARGET_UPLOADS"
echo "Restored $BACKUP_DIR into $TARGET_DB and $TARGET_UPLOADS"
