import { DomainError, validation, notFound } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import { extractExcerpt, extractInternalLinks } from "@mementos/markdown";
import type {
  Backlink,
  Collection,
  CollectionCreateInput,
  CollectionNode,
  CollectionUpdateInput,
  DeleteQuery,
  Note,
  NoteCapability,
  NoteCreateInput,
  NoteExport,
  NoteListQuery,
  NoteRevision,
  NoteUpdateInput,
  TagCount,
} from "@mementos/contracts";

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return (value as T) ?? fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function rowToNote(row: Row): Note {
  return {
    id: row.id as string,
    title: row.title as string,
    markdown: row.markdown as string,
    excerpt: row.excerpt as string,
    state: row.state as Note["state"],
    favorite: Boolean(row.favorite),
    tags: parseJson<string[]>(row.tags, []),
    projectId: (row.project_id as string | null) ?? null,
    collectionId: (row.collection_id as string | null) ?? null,
    templateId: (row.template_id as string | null) ?? null,
    capabilities: parseJson<NoteCapability[]>(row.capabilities, []),
    properties: parseJson<Record<string, unknown>>(row.properties, {}),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    revision: row.revision as number,
    archivedAt: (row.archived_at as string | null) ?? null,
    trashedAt: (row.trashed_at as string | null) ?? null,
  };
}

function rowToRevision(row: Row): NoteRevision {
  return {
    id: row.id as string,
    noteId: row.note_id as string,
    revision: row.revision as number,
    title: row.title as string,
    markdown: row.markdown as string,
    tags: parseJson<string[]>(row.tags, []),
    properties: parseJson<Record<string, unknown>>(row.properties, {}),
    reason: row.reason as string,
    createdAt: row.created_at as string,
  };
}

function rowToCollection(row: Row): Collection {
  return {
    id: row.id as string,
    name: row.name as string,
    parentId: (row.parent_id as string | null) ?? null,
    sortOrder: row.sort_order as number,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function encodeCursor(
  value: { updatedAt: string; id: string } | { sortValue: string | number | null; id: string },
): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function decodeCursor(cursor: string): {
  updatedAt?: string;
  sortValue?: string | number | null;
  id: string;
} {
  try {
    return JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw new DomainError("bad_request", "Invalid pagination cursor");
  }
}

function deriveTitle(title: string | undefined, markdown: string): string {
  if (title && title.trim().length > 0) return title.trim().slice(0, 300);
  const firstHeading = markdown.split("\n").find((line) => line.trim().length > 0);
  if (firstHeading) {
    const cleaned = firstHeading.replace(/^#+\s*/, "").trim();
    if (cleaned.length > 0) return cleaned.slice(0, 300);
  }
  return "Untitled";
}

function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.length > 0 ? slug.slice(0, 80) : "note";
}

export class NotesService {
  constructor(private readonly ctx: Ctx) {}

  private indexNote(note: Note): void {
    const db = this.ctx.db;
    db.prepare("DELETE FROM notes_fts WHERE note_id = ?").run(note.id);
    const attachmentTexts = db
      .prepare(
        "SELECT text FROM attachment_texts WHERE attachment_id IN (SELECT id FROM attachments WHERE note_id = ?)",
      )
      .all(note.id) as { text: string }[];
    const attachmentText = attachmentTexts.map((r) => r.text).join("\n");
    db.prepare(
      "INSERT INTO notes_fts (note_id, title, markdown, tags, properties, attachment_text) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(
      note.id,
      note.title,
      note.markdown,
      note.tags.join(" "),
      JSON.stringify(note.properties),
      attachmentText,
    );
  }

  private syncLinks(noteId: string, markdown: string): void {
    const db = this.ctx.db;
    db.prepare("DELETE FROM note_links WHERE source_note_id = ?").run(noteId);
    const links = extractInternalLinks(markdown);
    const insert = db.prepare(
      "INSERT OR IGNORE INTO note_links (source_note_id, target_title) VALUES (?, ?)",
    );
    for (const target of links) insert.run(noteId, target);
  }

  private requireNote(id: string): Note {
    const row = this.ctx.db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as Row | undefined;
    if (!row) throw notFound("Note", id);
    return rowToNote(row);
  }

  private checkIdempotency(key: string | undefined, scope: string): Note | null {
    if (!key) return null;
    const row = this.ctx.db
      .prepare("SELECT * FROM idempotency_keys WHERE key = ? AND scope = ?")
      .get(key, scope) as Row | undefined;
    if (!row) return null;
    return this.requireNote(row.entity_id as string);
  }

  private rememberIdempotency(key: string | undefined, scope: string, entityId: string): void {
    if (!key) return;
    this.ctx.db
      .prepare(
        "INSERT OR IGNORE INTO idempotency_keys (key, scope, entity_id, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(key, scope, entityId, this.ctx.nowIso());
  }

  create(input: NoteCreateInput, options?: { reason?: string; idempotencyScope?: string }): Note {
    const scope = options?.idempotencyScope ?? "note_create";
    const existing = this.checkIdempotency(input.idempotencyKey, scope);
    if (existing) return existing;
    if (input.templateId) this.requireTemplate(input.templateId);
    const ctx = this.ctx;
    return tx(ctx.db, () => {
      const id = ctx.id();
      const now = ctx.nowIso();
      const markdown = input.markdown ?? "";
      const title = deriveTitle(input.title, markdown);
      const tags = [...new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean))];
      const note: Note = {
        id,
        title,
        markdown,
        excerpt: extractExcerpt(markdown),
        state: "active",
        favorite: input.favorite ?? false,
        tags,
        projectId: input.projectId ?? null,
        collectionId: input.collectionId ?? null,
        templateId: input.templateId ?? null,
        capabilities: [],
        properties: input.properties ?? {},
        createdAt: now,
        updatedAt: now,
        revision: 1,
        archivedAt: null,
        trashedAt: null,
      };
      ctx.db
        .prepare(
          `INSERT INTO notes (id, title, markdown, excerpt, state, favorite, project_id, collection_id, template_id, tags, properties, capabilities, revision, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, '[]', 1, ?, ?)`,
        )
        .run(
          note.id,
          note.title,
          note.markdown,
          note.excerpt,
          note.favorite ? 1 : 0,
          note.projectId,
          note.collectionId,
          note.templateId,
          JSON.stringify(note.tags),
          JSON.stringify(note.properties),
          now,
          now,
        );
      this.insertRevision(note, options?.reason ?? "create");
      this.syncLinks(id, markdown);
      this.indexNote(note);
      this.rememberIdempotency(input.idempotencyKey, scope, id);
      return note;
    });
  }

  private requireTemplate(id: string): void {
    const row = this.ctx.db.prepare("SELECT id FROM templates WHERE id = ?").get(id);
    if (!row) throw notFound("Template", id);
  }

  private insertRevision(note: Note, reason: string): void {
    this.ctx.db
      .prepare(
        `INSERT INTO note_revisions (id, note_id, revision, title, markdown, tags, properties, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        this.ctx.id(),
        note.id,
        note.revision,
        note.title,
        note.markdown,
        JSON.stringify(note.tags),
        JSON.stringify(note.properties),
        reason,
        this.ctx.nowIso(),
      );
  }

  capture(markdown: string, input?: Omit<NoteCreateInput, "markdown">): Note {
    if (markdown.trim().length === 0)
      throw validation("A capture needs some text", { markdown: ["Text is required"] });
    return this.create({ ...input, markdown });
  }

  get(id: string): Note {
    return this.requireNote(id);
  }

  list(query: NoteListQuery): { items: Note[]; nextCursor: string | null } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.state) {
      where.push("state = ?");
      params.push(query.state);
    } else if (!query.includeAllStates) {
      where.push("state = 'active'");
    }
    if (query.projectId) {
      where.push("project_id = ?");
      params.push(query.projectId);
    }
    if (query.collectionId) {
      where.push("collection_id = ?");
      params.push(query.collectionId);
    }
    if (query.favorite !== undefined) {
      where.push("favorite = ?");
      params.push(query.favorite ? 1 : 0);
    }
    if (query.capability) {
      where.push("capabilities LIKE ?");
      params.push(`%"${query.capability}"%`);
    }
    if (query.tag) {
      where.push("EXISTS (SELECT 1 FROM json_each(notes.tags) WHERE json_each.value = ?)");
      params.push(query.tag);
    }
    const sort = query.sort ?? "recent";
    const order =
      sort === "title"
        ? "title COLLATE NOCASE ASC, id ASC"
        : sort === "updated"
          ? "updated_at ASC, id ASC"
          : "updated_at DESC, id DESC";
    const clauses = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
    let cursorClause = "";
    if (query.cursor) {
      const c = decodeCursor(query.cursor);
      if (sort === "title") {
        cursorClause = "AND (title COLLATE NOCASE > ? OR (title COLLATE NOCASE = ? AND id > ?))";
        params.push(String(c.sortValue ?? ""), String(c.sortValue ?? ""), c.id);
      } else if (sort === "updated") {
        cursorClause = "AND (updated_at > ? OR (updated_at = ? AND id > ?))";
        params.push(String(c.updatedAt ?? ""), String(c.updatedAt ?? ""), c.id);
      } else {
        cursorClause = "AND (updated_at < ? OR (updated_at = ? AND id < ?))";
        params.push(String(c.updatedAt ?? ""), String(c.updatedAt ?? ""), c.id);
      }
    }
    const rows = this.ctx.db
      .prepare(`SELECT * FROM notes ${clauses} ${cursorClause} ORDER BY ${order} LIMIT ?`)
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToNote);
    const last = items[items.length - 1];
    let nextCursor: string | null = null;
    if (hasMore && last) {
      nextCursor =
        sort === "title"
          ? encodeCursor({ sortValue: last.title, id: last.id })
          : encodeCursor({ updatedAt: last.updatedAt, id: last.id });
    }
    return { items, nextCursor };
  }

  update(id: string, input: NoteUpdateInput): Note {
    return tx(this.ctx.db, () => {
      const current = this.requireNote(id);
      if (current.revision !== input.expectedRevision) {
        throw new DomainError("revision_conflict", `Note ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${current.revision}`,
            ],
          },
          status: 409,
          current,
        });
      }
      if (input.projectId) this.requireProject(input.projectId);
      const next: Note = {
        ...current,
        title:
          input.title !== undefined
            ? input.title.trim().slice(0, 300) || "Untitled"
            : current.title,
        markdown: input.markdown !== undefined ? input.markdown : current.markdown,
        tags:
          input.tags !== undefined
            ? [...new Set(input.tags.map((t) => t.trim()).filter(Boolean))]
            : current.tags,
        projectId: input.projectId !== undefined ? input.projectId : current.projectId,
        collectionId: input.collectionId !== undefined ? input.collectionId : current.collectionId,
        favorite: input.favorite !== undefined ? input.favorite : current.favorite,
        properties: input.properties !== undefined ? input.properties : current.properties,
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      // Editing a trashed note is refused until restored.
      if (current.state === "trash")
        throw new DomainError("conflict", "Restore the note from trash before editing");
      next.excerpt = extractExcerpt(next.markdown);
      this.persist(next);
      this.insertRevision(next, "save");
      this.syncLinks(next.id, next.markdown);
      this.indexNote(next);
      return next;
    });
  }

  private requireProject(id: string): void {
    const row = this.ctx.db.prepare("SELECT id FROM projects WHERE id = ?").get(id);
    if (!row) throw notFound("Project", id);
  }

  private persist(note: Note): void {
    this.ctx.db
      .prepare(
        `UPDATE notes SET title = ?, markdown = ?, excerpt = ?, state = ?, favorite = ?, project_id = ?, collection_id = ?, template_id = ?,
         tags = ?, properties = ?, capabilities = ?, revision = ?, updated_at = ?, archived_at = ?, trashed_at = ? WHERE id = ?`,
      )
      .run(
        note.title,
        note.markdown,
        note.excerpt,
        note.state,
        note.favorite ? 1 : 0,
        note.projectId,
        note.collectionId,
        note.templateId,
        JSON.stringify(note.tags),
        JSON.stringify(note.properties),
        JSON.stringify(note.capabilities),
        note.revision,
        note.updatedAt,
        note.archivedAt,
        note.trashedAt,
        note.id,
      );
  }

  private setState(id: string, state: Note["state"], expectedRevision?: number): Note {
    return tx(this.ctx.db, () => {
      const current = this.requireNote(id);
      if (expectedRevision !== undefined && expectedRevision !== current.revision) {
        throw new DomainError("revision_conflict", `Note ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${expectedRevision} but server has ${current.revision}`,
            ],
          },
          current,
        });
      }
      const now = this.ctx.nowIso();
      const next: Note = {
        ...current,
        state,
        archivedAt: state === "archived" ? now : null,
        trashedAt: state === "trash" ? now : null,
        updatedAt: now,
      };
      this.persist(next);
      this.indexNote(next);
      return next;
    });
  }

  archive(id: string): Note {
    return this.setState(id, "archived");
  }

  trash(id: string): Note {
    return this.setState(id, "trash");
  }

  restore(id: string): Note {
    return this.setState(id, "active");
  }

  delete(id: string, query: DeleteQuery): { ok: true } {
    return tx(this.ctx.db, () => {
      const current = this.requireNote(id);
      if (!query.confirm) {
        throw new DomainError(
          "confirm_required",
          "Permanent delete requires explicit confirmation",
          {
            fields: { confirm: ["Set confirm=true to permanently delete this note"] },
          },
        );
      }
      if (query.expectedRevision !== undefined && query.expectedRevision !== current.revision) {
        throw new DomainError("revision_conflict", `Note ${id} was modified by another writer`);
      }
      this.ctx.db.prepare("DELETE FROM notes_fts WHERE note_id = ?").run(id);
      this.ctx.db.prepare("DELETE FROM notes WHERE id = ?").run(id);
      return { ok: true as const };
    });
  }

  revisions(
    noteId: string,
    limit: number,
    cursor?: string,
  ): { items: NoteRevision[]; nextCursor: string | null } {
    this.requireNote(noteId);
    const params: (string | number)[] = [noteId];
    let cursorClause = "";
    if (cursor) {
      const c = decodeCursor(cursor);
      cursorClause = "AND revision < ?";
      params.push(Number(c.sortValue ?? 0));
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM note_revisions WHERE note_id = ? ${cursorClause} ORDER BY revision DESC LIMIT ?`,
      )
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = page.map(rowToRevision);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: hasMore && last ? encodeCursor({ sortValue: last.revision, id: last.id }) : null,
    };
  }

  restoreRevision(noteId: string, revisionRowId: string, expectedRevision: number): Note {
    return tx(this.ctx.db, () => {
      const current = this.requireNote(noteId);
      if (current.revision !== expectedRevision) {
        throw new DomainError(
          "revision_conflict",
          `Note ${noteId} was modified by another writer`,
          {
            fields: {
              expectedRevision: [
                `Expected revision ${expectedRevision} but server has ${current.revision}`,
              ],
            },
            current,
          },
        );
      }
      const row = this.ctx.db
        .prepare("SELECT * FROM note_revisions WHERE note_id = ? AND id = ?")
        .get(noteId, revisionRowId) as Row | undefined;
      if (!row) throw notFound("Note revision", revisionRowId);
      const source = rowToRevision(row);
      const next: Note = {
        ...current,
        title: source.title,
        markdown: source.markdown,
        excerpt: extractExcerpt(source.markdown),
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      this.persist(next);
      this.insertRevision(next, `restore:${source.revision}`);
      this.syncLinks(next.id, next.markdown);
      this.indexNote(next);
      return next;
    });
  }

  backlinks(
    noteId: string,
    limit: number,
    cursor?: string,
  ): { items: Backlink[]; nextCursor: string | null } {
    const target = this.requireNote(noteId);
    const params: (string | number)[] = [target.title];
    let cursorClause = "";
    if (cursor) {
      const c = decodeCursor(cursor);
      cursorClause = "AND n.id < ?";
      params.push(c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT n.id, n.title, n.excerpt FROM note_links l JOIN notes n ON n.id = l.source_note_id
         WHERE l.target_title = ? AND n.state = 'active' ${cursorClause} ORDER BY n.id DESC LIMIT ?`,
      )
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items: Backlink[] = page.map((r) => ({
      noteId: r.id as string,
      title: r.title as string,
      excerpt: r.excerpt as string,
    }));
    const last = items[items.length - 1];
    return {
      items,
      nextCursor: hasMore && last ? encodeCursor({ sortValue: null, id: last.noteId }) : null,
    };
  }

  exportMarkdown(id: string): NoteExport {
    const note = this.requireNote(id);
    return {
      filename: `${slugifyFilename(note.title)}.md`,
      markdown: note.markdown,
      title: note.title,
      noteId: note.id,
      exportedAt: this.ctx.nowIso(),
    };
  }

  importMarkdown(
    entries: {
      filename: string;
      markdown: string;
      tags?: string[];
      collectionId?: string | null;
    }[],
    actor = "user",
  ): { imported: number; notes: Note[] } {
    const notes: Note[] = [];
    tx(this.ctx.db, () => {
      for (const entry of entries) {
        const heading = entry.markdown.match(/^#\s+(.+)$/m);
        const base = entry.filename.replace(/\.md$/i, "");
        const title = heading ? heading[1]!.trim() : base;
        const note = this.create(
          {
            title,
            markdown: entry.markdown,
            tags: entry.tags,
            collectionId: entry.collectionId ?? null,
          },
          { reason: `import:${actor}` },
        );
        notes.push(note);
      }
    });
    return { imported: notes.length, notes };
  }

  setCapabilities(noteId: string, add: NoteCapability[]): Note {
    return tx(this.ctx.db, () => {
      const note = this.requireNote(noteId);
      const merged = [...new Set([...note.capabilities, ...add])];
      const next: Note = { ...note, capabilities: merged, updatedAt: this.ctx.nowIso() };
      this.ctx.db
        .prepare("UPDATE notes SET capabilities = ?, updated_at = ? WHERE id = ?")
        .run(JSON.stringify(merged), next.updatedAt, noteId);
      return next;
    });
  }

  reindex(id: string): void {
    this.indexNote(this.requireNote(id));
  }

  getRaw(id: string): Row {
    const row = this.ctx.db.prepare("SELECT * FROM notes WHERE id = ?").get(id) as Row | undefined;
    if (!row) throw notFound("Note", id);
    return row;
  }
}

export class CollectionsService {
  constructor(private readonly ctx: Ctx) {}

  listTree(): CollectionNode[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM collections ORDER BY sort_order ASC, name COLLATE NOCASE ASC")
      .all() as Row[];
    const byId = new Map<string, CollectionNode>();
    for (const row of rows) {
      const c = rowToCollection(row);
      byId.set(c.id, { ...c, children: [] });
    }
    const roots: CollectionNode[] = [];
    for (const node of byId.values()) {
      if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId)!.children.push(node);
      else roots.push(node);
    }
    return roots;
  }

  create(input: CollectionCreateInput): Collection {
    return tx(this.ctx.db, () => {
      if (input.parentId && !this.exists(input.parentId))
        throw notFound("Collection", input.parentId);
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "INSERT INTO collections (id, name, parent_id, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .run(id, input.name.trim(), input.parentId ?? null, input.sortOrder ?? 0, now, now);
      return {
        id,
        name: input.name.trim(),
        parentId: input.parentId ?? null,
        sortOrder: input.sortOrder ?? 0,
        createdAt: now,
        updatedAt: now,
      };
    });
  }

  private exists(id: string): boolean {
    return Boolean(this.ctx.db.prepare("SELECT id FROM collections WHERE id = ?").get(id));
  }

  private isDescendant(candidateId: string, ofId: string): boolean {
    let current: string | null = ofId;
    let guard = 0;
    while (current && guard++ < 1000) {
      if (current === candidateId) return true;
      const row = this.ctx.db
        .prepare("SELECT parent_id FROM collections WHERE id = ?")
        .get(current) as Row | undefined;
      current = (row?.parent_id as string | null) ?? null;
    }
    return false;
  }

  update(id: string, input: CollectionUpdateInput): Collection {
    return tx(this.ctx.db, () => {
      const row = this.ctx.db.prepare("SELECT * FROM collections WHERE id = ?").get(id) as
        | Row
        | undefined;
      if (!row) throw notFound("Collection", id);
      const current = rowToCollection(row);
      if (input.parentId !== undefined && input.parentId !== null) {
        if (!this.exists(input.parentId)) throw notFound("Collection", input.parentId);
        if (input.parentId === id || this.isDescendant(input.parentId, id)) {
          throw validation("A collection cannot be moved inside itself", {
            parentId: ["Creates a cycle"],
          });
        }
      }
      const next: Collection = {
        ...current,
        name: input.name !== undefined ? input.name.trim() : current.name,
        parentId: input.parentId !== undefined ? input.parentId : current.parentId,
        sortOrder: input.sortOrder !== undefined ? input.sortOrder : current.sortOrder,
        updatedAt: this.ctx.nowIso(),
      };
      this.ctx.db
        .prepare(
          "UPDATE collections SET name = ?, parent_id = ?, sort_order = ?, updated_at = ? WHERE id = ?",
        )
        .run(next.name, next.parentId, next.sortOrder, next.updatedAt, id);
      return next;
    });
  }

  delete(id: string): { ok: true } {
    return tx(this.ctx.db, () => {
      if (!this.exists(id)) throw notFound("Collection", id);
      this.ctx.db.prepare("DELETE FROM collections WHERE id = ?").run(id);
      return { ok: true as const };
    });
  }
}

export class TagsService {
  constructor(private readonly ctx: Ctx) {}

  list(): TagCount[] {
    const rows = this.ctx.db
      .prepare(
        `SELECT json_each.value AS tag, COUNT(*) AS count FROM notes, json_each(notes.tags)
         WHERE notes.state = 'active' GROUP BY json_each.value ORDER BY count DESC, tag ASC`,
      )
      .all() as { tag: string; count: number }[];
    return rows.map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }
}
