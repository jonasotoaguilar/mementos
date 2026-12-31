import { existsSync } from "node:fs";
import { join } from "node:path";
import { createDomain, restoreBackup, verifyBackupFile } from "@mementos/domain";

const [command, ...args] = process.argv.slice(2);
const dbPath = process.env.MEMENTOS_DB ?? ".mementos/mementos.db";
const uploadsDir = process.env.MEMENTOS_UPLOADS ?? ".mementos/uploads";

if (command === "backup") {
  const target = args[0];
  if (!target) {
    console.error("Usage: backup-cli.ts backup <target-dir>");
    process.exit(2);
  }
  const domain = createDomain({ dbPath, uploadsDir });
  const result = domain.backup.backupTo(target);
  domain.db.close();
  console.log(JSON.stringify(result));
} else if (command === "restore") {
  const [backupDir, targetDb = dbPath, targetUploads = uploadsDir] = args;
  if (!backupDir) {
    console.error("Usage: backup-cli.ts restore <backup-dir> [target-db] [target-uploads]");
    process.exit(2);
  }
  try {
    console.log(JSON.stringify(restoreBackup(backupDir, targetDb, targetUploads)));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
} else if (command === "verify") {
  const dir = args[0];
  if (!dir) {
    console.error("Usage: backup-cli.ts verify <backup-dir>");
    process.exit(2);
  }
  const result = verifyBackupFile(join(dir, "mementos.db"));
  console.log(JSON.stringify(result));
  process.exit(result.ok ? 0 : 1);
} else {
  console.error("Usage: backup-cli.ts <backup|restore|verify> ...");
  process.exit(2);
}
