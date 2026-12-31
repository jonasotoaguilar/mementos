import { DomainError } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import { slugify } from "@mementos/markdown";
import type { SearchHit, SearchQuery } from "@mementos/contracts";

function quoteToken(token: string): string {
  const cleaned = token
    .replace(/["*^():]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned;
}

export function buildFtsQuery(input: string): string {
  const tokens = input
    .split(/\s+/)
    .map(quoteToken)
    .filter((t) => t.length > 0);
  if (tokens.length === 0)
    throw new DomainError("bad_request", "Search query has no searchable terms");
  return tokens.map((t) => `"${t.replace(/"/g, '""')}"*`).join(" AND ");
}

interface Section {
  id: string;
  title: string;
  text: string;
  start: number;
}

export function splitSections(markdown: string): Section[] {
  const lines = markdown.split("\n");
  const sections: { id: string; title: string; start: number; lines: string[] }[] = [];
  let current: { id: string; title: string; start: number; lines: string[] } | null = null;
  const used = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const match = /^(#{1,6})\s+(.+?)\s*#*$/.exec(line);
    if (match) {
      const rawTitle = match[2]!;
      let id = slugify(rawTitle) || `section-${i}`;
      const count = used.get(id) ?? 0;
      used.set(id, count + 1);
      if (count > 0) id = `${id}-${count}`;
      current = { id, title: rawTitle, start: i + 1, lines: [] };
      sections.push(current);
    } else if (current) {
      current.lines.push(line);
    }
  }
  return sections.map((s) => ({
    id: s.id,
    title: s.title,
    text: s.lines.join("\n").trim(),
    start: s.start,
  }));
}

export function sectionText(
  markdown: string,
  sectionId: string,
): { title: string; text: string } | null {
  const sections = splitSections(markdown);
  const found = sections.find((s) => s.id === sectionId);
  return found ? { title: found.title, text: found.text } : null;
}

export class SearchService {
  constructor(private readonly ctx: Ctx) {}

  search(query: SearchQuery): { items: SearchHit[]; nextCursor: string | null } {
    const db = this.ctx.db;
    const match = buildFtsQuery(query.q);
    const params: (string | number)[] = [match];
    const where: string[] = ["notes_fts MATCH ?"];
    if (query.state) {
      where.push("n.state = ?");
      params.push(query.state);
    } else {
      where.push("n.state = 'active'");
    }
    if (query.projectId) {
      where.push("n.project_id = ?");
      params.push(query.projectId);
    }
    if (query.collectionId) {
      where.push("n.collection_id = ?");
      params.push(query.collectionId);
    }
    if (query.templateId) {
      where.push("n.template_id = ?");
      params.push(query.templateId);
    }
    if (query.tag) {
      where.push("EXISTS (SELECT 1 FROM json_each(n.tags) WHERE json_each.value = ?)");
      params.push(query.tag);
    }
    const offset = query.cursor ? this.decodeOffset(query.cursor) : 0;
    const sql = `
      SELECT notes_fts.note_id AS note_id, bm25(notes_fts) AS rank,
             n.title AS title, n.markdown AS markdown, n.excerpt AS excerpt, n.state AS state,
             n.project_id AS project_id, n.tags AS tags, n.updated_at AS updated_at
      FROM notes_fts JOIN notes n ON n.id = notes_fts.note_id
      WHERE ${where.join(" AND ")}
      ORDER BY rank ASC, n.updated_at DESC, notes_fts.note_id ASC
      LIMIT ? OFFSET ?`;
    const rows = db.prepare(sql).all(...params, query.limit + 1, offset) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const terms = query.q.toLowerCase().split(/\s+/).filter(Boolean);
    const items: SearchHit[] = [];
    for (const row of page) {
      const markdown = row.markdown as string;
      let sections = splitSections(markdown);
      if (query.section) {
        sections = sections.filter(
          (s) => s.id === query.section || slugify(s.title) === query.section,
        );
        if (sections.length === 0) continue;
      }
      const matchingSection =
        sections.find((s) =>
          terms.some((t) => s.text.toLowerCase().includes(t) || s.title.toLowerCase().includes(t)),
        ) ??
        sections[0] ??
        null;
      const linkRows = db
        .prepare("SELECT target_title FROM note_links WHERE source_note_id = ?")
        .all(String(row.note_id)) as { target_title: string }[];
      items.push({
        noteId: row.note_id as string,
        title: row.title as string,
        excerpt: this.excerptFor(markdown, row.excerpt as string, terms),
        sectionId: matchingSection?.id ?? null,
        sectionTitle: matchingSection?.title ?? null,
        rank: Number(row.rank),
        updatedAt: row.updated_at as string,
        state: row.state as SearchHit["state"],
        projectId: (row.project_id as string | null) ?? null,
        tags: JSON.parse(row.tags as string) as string[],
        links: query.expandRelations ? linkRows.map((l) => l.target_title) : [],
      });
    }
    return { items, nextCursor: hasMore ? this.encodeOffset(offset + query.limit) : null };
  }

  private excerptFor(markdown: string, fallback: string, terms: string[]): string {
    const lower = markdown.toLowerCase();
    let index = -1;
    for (const term of terms) {
      const found = lower.indexOf(term);
      if (found >= 0 && (index < 0 || found < index)) index = found;
    }
    if (index < 0) return fallback;
    const start = Math.max(0, index - 60);
    const end = Math.min(markdown.length, index + 140);
    const slice = markdown.slice(start, end).replace(/\s+/g, " ").trim();
    return `${start > 0 ? "…" : ""}${slice}${end < markdown.length ? "…" : ""}`;
  }

  private encodeOffset(offset: number): string {
    return Buffer.from(JSON.stringify({ offset }), "utf8").toString("base64url");
  }

  private decodeOffset(cursor: string): number {
    try {
      const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
        offset?: number;
      };
      if (typeof parsed.offset !== "number" || parsed.offset < 0) throw new Error("bad");
      return parsed.offset;
    } catch {
      throw new DomainError("bad_request", "Invalid pagination cursor");
    }
  }

  rebuild(): { indexed: number; notes: number } {
    const db = this.ctx.db;
    return tx(db, () => {
      db.exec("DELETE FROM notes_fts");
      const notes = db.prepare("SELECT * FROM notes").all() as Row[];
      const insert = db.prepare(
        "INSERT INTO notes_fts (note_id, title, markdown, tags, properties, attachment_text) VALUES (?, ?, ?, ?, ?, ?)",
      );
      for (const row of notes) {
        const texts = db
          .prepare(
            "SELECT text FROM attachment_texts WHERE attachment_id IN (SELECT id FROM attachments WHERE note_id = ?)",
          )
          .all(row.id as string) as { text: string }[];
        insert.run(
          row.id as string,
          row.title as string,
          row.markdown as string,
          (JSON.parse(row.tags as string) as string[]).join(" "),
          String(row.properties),
          texts.map((t) => t.text).join("\n"),
        );
      }
      return { indexed: notes.length, notes: notes.length };
    });
  }
}
