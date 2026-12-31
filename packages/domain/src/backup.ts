import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  WorkspaceExport,
  WorkspaceImportInput,
  WorkspaceImportResult,
} from "@mementos/contracts";
import { validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { SearchService } from "./search.js";

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export class BackupService {
  constructor(
    private readonly ctx: Ctx,
    private readonly search: SearchService,
  ) {}

  exportWorkspace(): WorkspaceExport {
    const db = this.ctx.db;
    const notes = (db.prepare("SELECT * FROM notes").all() as Row[]).map((r) => ({
      id: r.id as string,
      title: r.title as string,
      markdown: r.markdown as string,
      excerpt: r.excerpt as string,
      state: r.state as WorkspaceExport["notes"][number]["state"],
      favorite: Boolean(r.favorite),
      tags: parseJson<string[]>(r.tags, []),
      projectId: (r.project_id as string | null) ?? null,
      collectionId: (r.collection_id as string | null) ?? null,
      templateId: (r.template_id as string | null) ?? null,
      capabilities: parseJson<WorkspaceExport["notes"][number]["capabilities"]>(r.capabilities, []),
      properties: parseJson<Record<string, unknown>>(r.properties, {}),
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
      revision: r.revision as number,
      archivedAt: (r.archived_at as string | null) ?? null,
      trashedAt: (r.trashed_at as string | null) ?? null,
    }));
    const revisions = (db.prepare("SELECT * FROM note_revisions").all() as Row[]).map((r) => ({
      id: r.id as string,
      noteId: r.note_id as string,
      revision: r.revision as number,
      title: r.title as string,
      markdown: r.markdown as string,
      tags: parseJson<string[]>(r.tags, []),
      properties: parseJson<Record<string, unknown>>(r.properties, {}),
      reason: r.reason as string,
      createdAt: r.created_at as string,
    }));
    const collections = (db.prepare("SELECT * FROM collections").all() as Row[]).map((r) => ({
      id: r.id as string,
      name: r.name as string,
      parentId: (r.parent_id as string | null) ?? null,
      sortOrder: r.sort_order as number,
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
    }));
    const templates = (db.prepare("SELECT * FROM templates").all() as Row[]).map((r) => ({
      id: r.id as string,
      slug: r.slug as string,
      name: r.name as string,
      category: r.category as WorkspaceExport["templates"][number]["category"],
      description: r.description as string,
      markdown: r.markdown as string,
      fields: parseJson<WorkspaceExport["templates"][number]["fields"]>(r.fields, []),
      defaultTags: parseJson<string[]>(r.default_tags, []),
      actions: parseJson<string[]>(r.actions, []),
      capabilities: parseJson<WorkspaceExport["templates"][number]["capabilities"]>(
        r.capabilities,
        [],
      ),
      builtIn: Boolean(r.built_in),
      createdAt: r.created_at as string,
      updatedAt: r.updated_at as string,
    }));
    const attachments = (db.prepare("SELECT * FROM attachments").all() as Row[]).map((r) => {
      const path = r.storage_path as string;
      const contentBase64 = existsSync(path) ? readFileSync(path).toString("base64") : "";
      return {
        id: r.id as string,
        noteId: (r.note_id as string | null) ?? null,
        filename: r.filename as string,
        mime: r.mime as string,
        size: r.size as number,
        sha256: r.sha256 as string,
        textExtracted: Boolean(r.text_extracted),
        createdAt: r.created_at as string,
        contentBase64,
      };
    });
    const profileRow = db.prepare("SELECT * FROM profile WHERE id = 'default'").get() as
      | Row
      | undefined;
    const profile = profileRow
      ? {
          displayName: profileRow.display_name as string,
          handle: profileRow.handle as string,
          birthday: (profileRow.birthday as string | null) ?? null,
          timezone: profileRow.timezone as string,
          bio: profileRow.bio as string,
          progressionEnabled: Boolean(profileRow.progression_enabled),
          updatedAt: profileRow.updated_at as string,
        }
      : null;
    const bundle: WorkspaceExport = {
      version: 1,
      exportedAt: this.ctx.nowIso(),
      notes,
      revisions,
      collections,
      templates,
      attachments,
      projects: db.prepare("SELECT * FROM projects").all() as unknown[],
      tickets: db.prepare("SELECT * FROM tickets").all() as unknown[],
      tasks: db.prepare("SELECT * FROM tasks").all() as unknown[],
      events: db.prepare("SELECT * FROM events").all() as unknown[],
      notebooks: db.prepare("SELECT * FROM notebooks").all() as unknown[],
      cards: db.prepare("SELECT * FROM flashcards").all() as unknown[],
      reviewLogs: db.prepare("SELECT * FROM review_logs").all() as unknown[],
      xpEvents: db.prepare("SELECT * FROM xp_events").all() as unknown[],
      profile,
      achievements: db.prepare("SELECT * FROM achievements").all() as unknown[],
      challenges: db.prepare("SELECT * FROM challenges").all() as unknown[],
      audit: db.prepare("SELECT * FROM audit_log").all() as unknown[],
    };
    return bundle;
  }

  importWorkspace(input: WorkspaceImportInput): WorkspaceImportResult {
    const bundle = input.bundle;
    if (bundle.version !== 1)
      throw validation("Unsupported workspace export version", {
        version: ["Only version 1 is supported"],
      });
    const db = this.ctx.db;
    return tx(db, () => {
      if (input.mode === "replace") {
        const tables = [
          "note_revisions",
          "notes",
          "collections",
          "templates",
          "attachments",
          "projects",
          "tickets",
          "project_activity",
          "notebooks",
          "flashcards",
          "review_logs",
          "study_sessions",
          "tasks",
          "events",
          "xp_events",
          "achievements",
          "challenges",
        ];
        for (const table of tables) db.prepare(`DELETE FROM ${table}`).run();
        db.prepare("DELETE FROM note_links").run();
      }
      const now = this.ctx.nowIso();
      for (const c of bundle.collections) {
        db.prepare(
          "INSERT OR IGNORE INTO collections (id, name, parent_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ).run(c.id, c.name, c.parentId, c.sortOrder, c.createdAt, c.updatedAt);
      }
      const templateIdMap = new Map<string, string>();
      for (const t of bundle.templates) {
        if (input.mode === "replace") {
          db.prepare("DELETE FROM templates WHERE slug = ?").run(t.slug);
        }
        const existingBySlug = db.prepare("SELECT id FROM templates WHERE slug = ?").get(t.slug) as
          | { id: string }
          | undefined;
        if (existingBySlug) {
          templateIdMap.set(t.id, existingBySlug.id);
          db.prepare(
            "UPDATE templates SET name = ?, category = ?, description = ?, markdown = ?, fields = ?, default_tags = ?, actions = ?, capabilities = ?, built_in = ?, updated_at = ? WHERE id = ?",
          ).run(
            t.name,
            t.category,
            t.description,
            t.markdown,
            JSON.stringify(t.fields),
            JSON.stringify(t.defaultTags),
            JSON.stringify(t.actions),
            JSON.stringify(t.capabilities),
            t.builtIn ? 1 : 0,
            t.updatedAt,
            existingBySlug.id,
          );
        } else {
          templateIdMap.set(t.id, t.id);
          db.prepare(
            "INSERT OR IGNORE INTO templates (id, slug, name, category, description, markdown, fields, default_tags, actions, capabilities, built_in, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(
            t.id,
            t.slug,
            t.name,
            t.category,
            t.description,
            t.markdown,
            JSON.stringify(t.fields),
            JSON.stringify(t.defaultTags),
            JSON.stringify(t.actions),
            JSON.stringify(t.capabilities),
            t.builtIn ? 1 : 0,
            t.createdAt,
            t.updatedAt,
          );
        }
      }
      for (const raw of bundle.projects as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO projects (id, name, key, description, statuses, github_repo, archived_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.name),
          String(raw.key),
          String(raw.description ?? ""),
          String(raw.statuses),
          (raw.github_repo as string | null) ?? null,
          (raw.archived_at as string | null) ?? null,
          String(raw.created_at),
          String(raw.updated_at),
        );
      }
      for (const n of bundle.notes) {
        db.prepare(
          `INSERT OR IGNORE INTO notes (id, title, markdown, excerpt, state, favorite, project_id, collection_id, template_id, tags, properties, capabilities, revision, created_at, updated_at, archived_at, trashed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          n.id,
          n.title,
          n.markdown,
          n.excerpt,
          n.state,
          n.favorite ? 1 : 0,
          n.projectId,
          n.collectionId,
          n.templateId ? (templateIdMap.get(n.templateId) ?? n.templateId) : null,
          JSON.stringify(n.tags),
          JSON.stringify(n.properties),
          JSON.stringify(n.capabilities),
          n.revision,
          n.createdAt,
          n.updatedAt,
          n.archivedAt,
          n.trashedAt,
        );
      }
      for (const r of bundle.revisions) {
        db.prepare(
          "INSERT OR IGNORE INTO note_revisions (id, note_id, revision, title, markdown, tags, properties, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          r.id,
          r.noteId,
          r.revision,
          r.title,
          r.markdown,
          JSON.stringify(r.tags),
          JSON.stringify(r.properties),
          r.reason,
          r.createdAt,
        );
      }
      mkdirSync(this.ctx.uploadsDir, { recursive: true });
      for (const a of bundle.attachments) {
        const ext = a.filename.includes(".")
          ? a.filename.slice(a.filename.lastIndexOf(".")).toLowerCase()
          : "";
        const dir = join(this.ctx.uploadsDir, a.sha256.slice(0, 2));
        mkdirSync(dir, { recursive: true });
        const storagePath = join(dir, `${a.id}${ext}`);
        if (a.contentBase64 && !existsSync(storagePath)) {
          writeFileSync(storagePath, Buffer.from(a.contentBase64, "base64"));
        }
        db.prepare(
          "INSERT OR IGNORE INTO attachments (id, note_id, filename, mime, size, sha256, storage_path, text_extracted, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          a.id,
          a.noteId,
          a.filename,
          a.mime,
          a.size,
          a.sha256,
          storagePath,
          a.textExtracted ? 1 : 0,
          a.createdAt,
        );
      }
      for (const raw of bundle.tickets as Record<string, unknown>[]) {
        db.prepare(
          `INSERT OR IGNORE INTO tickets (id, project_id, note_id, key, title, kind, status, blocked, blocked_reason, priority, effort, labels, deadline, milestone, github_repo, github_number, github_url, github_state, github_synced_at, published_at, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          String(raw.id),
          String(raw.project_id),
          String(raw.note_id),
          String(raw.key),
          String(raw.title),
          String(raw.kind),
          String(raw.status),
          raw.blocked ? 1 : 0,
          (raw.blocked_reason as string | null) ?? null,
          String(raw.priority),
          String(raw.effort),
          String(raw.labels ?? "[]"),
          (raw.deadline as string | null) ?? null,
          (raw.milestone as string | null) ?? null,
          (raw.github_repo as string | null) ?? null,
          (raw.github_number as number | null) ?? null,
          (raw.github_url as string | null) ?? null,
          (raw.github_state as string | null) ?? null,
          (raw.github_synced_at as string | null) ?? null,
          (raw.published_at as string | null) ?? null,
          String(raw.created_at),
          String(raw.updated_at),
          Number(raw.revision ?? 1),
        );
      }
      for (const raw of bundle.tasks as Record<string, unknown>[]) {
        db.prepare(
          `INSERT OR IGNORE INTO tasks (id, note_id, project_id, title, done, due_date, due_time, reminder_at, sync_to_calendar, list_id, tags, recurrence, completed_at, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          String(raw.id),
          (raw.note_id as string | null) ?? null,
          (raw.project_id as string | null) ?? null,
          String(raw.title),
          raw.done ? 1 : 0,
          (raw.due_date as string | null) ?? null,
          (raw.due_time as string | null) ?? null,
          (raw.reminder_at as string | null) ?? null,
          raw.sync_to_calendar ? 1 : 0,
          (raw.list_id as string | null) ?? null,
          String(raw.tags ?? "[]"),
          (raw.recurrence as string | null) ?? null,
          (raw.completed_at as string | null) ?? null,
          String(raw.created_at),
          String(raw.updated_at),
          Number(raw.revision ?? 1),
        );
      }
      for (const raw of bundle.events as Record<string, unknown>[]) {
        db.prepare(
          `INSERT OR IGNORE INTO events (id, title, description, start, end, all_day, location, note_id, task_id, source, external_id, google_event_id, google_synced_at, source_updated_at, recurrence, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          String(raw.id),
          String(raw.title),
          String(raw.description ?? ""),
          String(raw.start),
          (raw.end as string | null) ?? null,
          raw.all_day ? 1 : 0,
          (raw.location as string | null) ?? null,
          (raw.note_id as string | null) ?? null,
          (raw.task_id as string | null) ?? null,
          String(raw.source ?? "local"),
          (raw.external_id as string | null) ?? null,
          ((raw.google_event_id ?? raw.googleEventId) as string | null) ?? null,
          ((raw.google_synced_at ?? raw.googleSyncedAt) as string | null) ?? null,
          (raw.source_updated_at as string | null) ?? null,
          (raw.recurrence as string | null) ?? null,
          String(raw.created_at),
          String(raw.updated_at),
          Number(raw.revision ?? 1),
        );
      }
      for (const raw of bundle.notebooks as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO notebooks (id, title, kind, parent_id, note_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.title),
          String(raw.kind ?? "notebook"),
          (raw.parent_id as string | null) ?? null,
          (raw.note_id as string | null) ?? null,
          String(raw.created_at),
          String(raw.updated_at),
        );
      }
      for (const raw of bundle.cards as Record<string, unknown>[]) {
        db.prepare(
          `INSERT OR IGNORE INTO flashcards (id, notebook_id, note_id, front, back, state, source_ref, scheduled, fsrs_due, fsrs_stability, fsrs_difficulty, fsrs_elapsed_days, fsrs_scheduled_days, fsrs_reps, fsrs_lapses, fsrs_last_review, fsrs_state, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          String(raw.id),
          (raw.notebook_id as string | null) ?? null,
          (raw.note_id as string | null) ?? null,
          String(raw.front),
          String(raw.back),
          String(raw.state ?? "draft"),
          (raw.source_ref as string | null) ?? null,
          Number(raw.scheduled ?? 0),
          String(raw.fsrs_due),
          Number(raw.fsrs_stability ?? 0),
          Number(raw.fsrs_difficulty ?? 0),
          Number(raw.fsrs_elapsed_days ?? 0),
          Number(raw.fsrs_scheduled_days ?? 0),
          Number(raw.fsrs_reps ?? 0),
          Number(raw.fsrs_lapses ?? 0),
          (raw.fsrs_last_review as string | null) ?? null,
          Number(raw.fsrs_state ?? 0),
          String(raw.created_at),
          String(raw.updated_at),
          Number(raw.revision ?? 1),
        );
      }
      for (const raw of bundle.reviewLogs as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO review_logs (id, card_id, rating, state_before, scheduled_days, elapsed_days, reviewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.card_id),
          Number(raw.rating),
          Number(raw.state_before),
          Number(raw.scheduled_days ?? 0),
          Number(raw.elapsed_days ?? 0),
          String(raw.reviewed_at),
        );
      }
      for (const raw of bundle.xpEvents as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO xp_events (id, skill, amount, reason, source_type, source_id, idempotency_key, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.skill),
          Number(raw.amount),
          String(raw.reason),
          String(raw.source_type),
          String(raw.source_id),
          String(raw.idempotency_key),
          String(raw.metadata ?? "{}"),
          String(raw.created_at),
        );
      }
      if (bundle.profile) {
        const p = bundle.profile as Record<string, unknown>;
        db.prepare(
          `INSERT INTO profile (id, display_name, handle, birthday, timezone, bio, progression_enabled, updated_at) VALUES ('default', ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET display_name = excluded.display_name, handle = excluded.handle, birthday = excluded.birthday, timezone = excluded.timezone, bio = excluded.bio, progression_enabled = excluded.progression_enabled, updated_at = excluded.updated_at`,
        ).run(
          String(p.displayName ?? p.display_name ?? "Mementos"),
          String(p.handle ?? "@mementos"),
          (p.birthday as string | null) ?? null,
          String(p.timezone ?? "UTC"),
          String(p.bio ?? ""),
          p.progressionEnabled || p.progression_enabled ? 1 : 0,
          String(p.updatedAt ?? p.updated_at ?? now),
        );
      }
      for (const raw of bundle.achievements as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO achievements (key, unlocked_at, progress_current, progress_target) VALUES (?, ?, ?, ?)",
        ).run(
          String(raw.key),
          String(raw.unlocked_at ?? ""),
          Number(raw.progress_current ?? 0),
          Number(raw.progress_target ?? 0),
        );
      }
      for (const raw of bundle.challenges as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO challenges (id, title, goal_type, target, progress, window, status, xp_reward, started_at, expires_at, completed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.title),
          String(raw.goal_type),
          Number(raw.target),
          Number(raw.progress ?? 0),
          String(raw.window ?? "day"),
          String(raw.status ?? "active"),
          Number(raw.xp_reward ?? 0),
          String(raw.started_at),
          String(raw.expires_at),
          (raw.completed_at as string | null) ?? null,
        );
      }
      for (const raw of bundle.audit as Record<string, unknown>[]) {
        db.prepare(
          "INSERT OR IGNORE INTO audit_log (id, actor, actor_type, action, target_type, target_id, outcome, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          String(raw.id),
          String(raw.actor),
          String(raw.actor_type),
          String(raw.action),
          String(raw.target_type),
          (raw.target_id as string | null) ?? null,
          String(raw.outcome),
          String(raw.detail ?? ""),
          String(raw.created_at),
        );
      }
      this.search.rebuild();
      return {
        imported: {
          notes: bundle.notes.length,
          revisions: bundle.revisions.length,
          collections: bundle.collections.length,
          templates: bundle.templates.length,
          attachments: bundle.attachments.length,
        },
      };
    });
  }

  /** Consistent backup using SQLite VACUUM INTO plus the attachments directory. */
  backupTo(targetDir: string): {
    database: string;
    attachments: string;
    manifest: string;
    createdAt: string;
  } {
    mkdirSync(targetDir, { recursive: true });
    const createdAt = this.ctx.nowIso();
    const database = join(targetDir, "mementos.db");
    if (existsSync(database)) {
      // VACUUM INTO requires a non-existent target file.
      const { unlinkSync } = require("node:fs") as typeof import("node:fs");
      unlinkSync(database);
    }
    this.ctx.db.prepare("VACUUM INTO ?").run(database);
    const attachments = join(targetDir, "uploads");
    mkdirSync(attachments, { recursive: true });
    if (existsSync(this.ctx.uploadsDir)) {
      this.copyDir(this.ctx.uploadsDir, attachments);
    }
    const manifest = join(targetDir, "backup-manifest.json");
    writeFileSync(
      manifest,
      JSON.stringify({ createdAt, database: "mementos.db", attachments: "uploads" }, null, 2),
    );
    return { database, attachments, manifest, createdAt };
  }

  private copyDir(from: string, to: string): void {
    for (const entry of readdirSync(from)) {
      const source = join(from, entry);
      const target = join(to, entry);
      if (statSync(source).isDirectory()) {
        mkdirSync(target, { recursive: true });
        this.copyDir(source, target);
      } else {
        copyFileSync(source, target);
      }
    }
  }
}

/** Verify a backup database file opens and passes SQLite integrity_check. */
export function verifyBackupFile(backupDbPath: string): { ok: boolean; integrity: string } {
  const db = new DatabaseSync(backupDbPath);
  try {
    const row = db.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
    return { ok: row.integrity_check === "ok", integrity: row.integrity_check };
  } finally {
    db.close();
  }
}

/** Copy a verified backup directory into the target database path and uploads directory. */
export function restoreBackup(
  backupDir: string,
  targetDb: string,
  targetUploads: string,
): {
  restored: true;
  database: string;
  uploads: string;
  verification: { ok: boolean; integrity: string };
} {
  const sourceDb = join(backupDir, "mementos.db");
  if (!existsSync(sourceDb)) throw new Error(`Backup database not found at ${sourceDb}`);
  const verification = verifyBackupFile(sourceDb);
  if (!verification.ok) throw new Error(`Backup integrity check failed: ${verification.integrity}`);
  mkdirSync(join(targetDb, ".."), { recursive: true });
  copyFileSync(sourceDb, targetDb);
  const sourceUploads = join(backupDir, "uploads");
  if (existsSync(sourceUploads)) {
    mkdirSync(targetUploads, { recursive: true });
    cpSync(sourceUploads, targetUploads, { recursive: true });
  }
  return { restored: true, database: targetDb, uploads: targetUploads, verification };
}
