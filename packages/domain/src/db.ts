import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { MIGRATIONS, currentVersion } from "./schema.js";

export type Db = DatabaseSync;
export type Row = Record<string, unknown>;

export interface OpenDatabaseOptions {
  path: string;
  migrate?: boolean;
}

export function openDatabase(options: OpenDatabaseOptions): Db {
  if (options.path !== ":memory:" && !options.path.startsWith("file:")) {
    mkdirSync(dirname(options.path), { recursive: true });
  }
  const db = new DatabaseSync(options.path);
  db.exec("PRAGMA foreign_keys = ON;");
  if (options.path !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec("PRAGMA busy_timeout = 5000;");
  if (options.migrate !== false) migrate(db);
  return db;
}

export function migrate(db: Db): number[] {
  db.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);`,
  );
  const appliedRows = db
    .prepare("SELECT version FROM schema_migrations ORDER BY version")
    .all() as { version: number }[];
  const applied = new Set(appliedRows.map((r) => r.version));
  const newlyApplied: number[] = [];
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.version)) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(migration.sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(
        migration.version,
        migration.name,
        new Date().toISOString(),
      );
      db.exec("COMMIT");
      newlyApplied.push(migration.version);
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return newlyApplied;
}

/** Drop all known objects (used by tests to verify down/up migration). */
export function migrateDown(db: Db): void {
  db.exec("PRAGMA foreign_keys = OFF;");
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%'",
    )
    .all() as { name: string }[];
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const { name } of tables) {
      db.exec(`DROP TABLE IF EXISTS "${name.replace(/"/g, '""')}"`);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  db.exec("PRAGMA foreign_keys = ON;");
}

export function schemaVersion(db: Db): number {
  try {
    const row = db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get() as
      | { v: number | null }
      | undefined;
    return row?.v ?? 0;
  } catch {
    return 0;
  }
}

export function latestVersion(): number {
  return currentVersion();
}

let savepointCounter = 0;

/** Run `fn` inside a transaction (nested calls use savepoints). */
export function tx<T>(db: Db, fn: () => T): T {
  const depth = (db as unknown as { __txDepth?: number }).__txDepth ?? 0;
  if (depth === 0) {
    db.exec("BEGIN IMMEDIATE");
    (db as unknown as { __txDepth?: number }).__txDepth = 1;
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    } finally {
      (db as unknown as { __txDepth?: number }).__txDepth = 0;
    }
  }
  const sp = `sp_${++savepointCounter}`;
  db.exec(`SAVEPOINT ${sp}`);
  (db as unknown as { __txDepth?: number }).__txDepth = depth + 1;
  try {
    const result = fn();
    db.exec(`RELEASE ${sp}`);
    return result;
  } catch (error) {
    db.exec(`ROLLBACK TO ${sp}`);
    db.exec(`RELEASE ${sp}`);
    throw error;
  } finally {
    (db as unknown as { __txDepth?: number }).__txDepth = depth;
  }
}

export function nowIso(clock: () => Date): string {
  return clock().toISOString();
}
