import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type {
  Note,
  NoteFromTemplateInput,
  Template,
  TemplateCreateInput,
  TemplateListQuery,
  TemplateUpdateInput,
} from "@mementos/contracts";
import {
  BUILTIN_TEMPLATES,
  exportTemplate,
  importTemplates,
  validateTemplateDefinition,
  validateTemplateValues,
} from "@mementos/templates";
import type { NotesService } from "./notes.js";

function rowToTemplate(row: Row): Template {
  return {
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    category: row.category as Template["category"],
    description: row.description as string,
    markdown: row.markdown as string,
    fields: JSON.parse(row.fields as string) as Template["fields"],
    defaultTags: JSON.parse(row.default_tags as string) as string[],
    actions: JSON.parse(row.actions as string) as string[],
    capabilities: JSON.parse(row.capabilities as string) as Template["capabilities"],
    builtIn: Boolean(row.built_in),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export class TemplatesService {
  constructor(
    private readonly ctx: Ctx,
    private readonly notes: NotesService,
  ) {}

  ensureSeeded(): void {
    const db = this.ctx.db;
    const count = (
      db.prepare("SELECT COUNT(*) AS c FROM templates WHERE built_in = 1").get() as { c: number }
    ).c;
    if (count >= BUILTIN_TEMPLATES.length) return;
    tx(db, () => {
      const now = this.ctx.nowIso();
      for (const def of BUILTIN_TEMPLATES) {
        const existing = db.prepare("SELECT id FROM templates WHERE slug = ?").get(def.slug) as
          | Row
          | undefined;
        if (existing) {
          db.prepare(
            `UPDATE templates SET name = ?, category = ?, description = ?, markdown = ?, fields = ?, default_tags = ?, actions = ?, capabilities = ?, built_in = 1, updated_at = ? WHERE id = ?`,
          ).run(
            def.name,
            def.category,
            def.description,
            def.markdown,
            JSON.stringify(def.fields),
            JSON.stringify(def.defaultTags),
            JSON.stringify(def.actions),
            JSON.stringify(def.capabilities),
            now,
            existing.id as string,
          );
        } else {
          db.prepare(
            `INSERT INTO templates (id, slug, name, category, description, markdown, fields, default_tags, actions, capabilities, built_in, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          ).run(
            this.ctx.id(),
            def.slug,
            def.name,
            def.category,
            def.description,
            def.markdown,
            JSON.stringify(def.fields),
            JSON.stringify(def.defaultTags),
            JSON.stringify(def.actions),
            JSON.stringify(def.capabilities),
            now,
            now,
          );
        }
      }
    });
  }

  list(filter: TemplateListQuery): Template[] {
    this.ensureSeeded();
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (filter.category) {
      where.push("category = ?");
      params.push(filter.category);
    }
    if (filter.builtIn !== undefined) {
      where.push("built_in = ?");
      params.push(filter.builtIn ? 1 : 0);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM templates ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY category ASC, name COLLATE NOCASE ASC`,
      )
      .all(...params) as Row[];
    return rows.map(rowToTemplate);
  }

  get(id: string): Template {
    const row = this.ctx.db.prepare("SELECT * FROM templates WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Template", id);
    return rowToTemplate(row);
  }

  getBySlug(slug: string): Template | null {
    this.ensureSeeded();
    const row = this.ctx.db.prepare("SELECT * FROM templates WHERE slug = ?").get(slug) as
      | Row
      | undefined;
    return row ? rowToTemplate(row) : null;
  }

  create(input: TemplateCreateInput): Template {
    const result = validateTemplateDefinition(input);
    if (!result.ok || !result.template) throw validation("Template is invalid", result.errors);
    const def = result.template;
    return tx(this.ctx.db, () => {
      if (this.ctx.db.prepare("SELECT id FROM templates WHERE slug = ?").get(def.slug)) {
        throw new DomainError("already_exists", `Template slug '${def.slug}' already exists`, {
          fields: { slug: ["Already in use"] },
        });
      }
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          `INSERT INTO templates (id, slug, name, category, description, markdown, fields, default_tags, actions, capabilities, built_in, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        )
        .run(
          id,
          def.slug,
          def.name,
          def.category,
          def.description,
          def.markdown,
          JSON.stringify(def.fields),
          JSON.stringify(def.defaultTags),
          JSON.stringify(def.actions),
          JSON.stringify(def.capabilities),
          now,
          now,
        );
      return this.get(id);
    });
  }

  update(id: string, input: TemplateUpdateInput): Template {
    const current = this.get(id);
    if (current.builtIn)
      throw new DomainError(
        "forbidden",
        "Built-in templates cannot be edited; duplicate it instead",
      );
    const merged = validateTemplateDefinition({ ...current, ...input });
    if (!merged.ok || !merged.template) throw validation("Template is invalid", merged.errors);
    const def = merged.template;
    return tx(this.ctx.db, () => {
      this.ctx.db
        .prepare(
          `UPDATE templates SET slug = ?, name = ?, category = ?, description = ?, markdown = ?, fields = ?, default_tags = ?, actions = ?, capabilities = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          def.slug,
          def.name,
          def.category,
          def.description,
          def.markdown,
          JSON.stringify(def.fields),
          JSON.stringify(def.defaultTags),
          JSON.stringify(def.actions),
          JSON.stringify(def.capabilities),
          this.ctx.nowIso(),
          id,
        );
      return this.get(id);
    });
  }

  delete(id: string): { ok: true } {
    const current = this.get(id);
    if (current.builtIn) throw new DomainError("forbidden", "Built-in templates cannot be deleted");
    this.ctx.db.prepare("DELETE FROM templates WHERE id = ?").run(id);
    return { ok: true as const };
  }

  exportTemplate(id: string): string {
    return exportTemplate(this.get(id));
  }

  importTemplates(json: string): { imported: Template[]; errors: string[] } {
    const parsed = importTemplates(json);
    if (!parsed.ok) return { imported: [], errors: parsed.errors };
    const imported: Template[] = [];
    tx(this.ctx.db, () => {
      for (const def of parsed.templates) {
        const existing = this.ctx.db
          .prepare("SELECT id FROM templates WHERE slug = ?")
          .get(def.slug) as Row | undefined;
        if (existing) {
          const updated = this.update(existing.id as string, def);
          imported.push(updated);
        } else {
          imported.push(this.create(def));
        }
      }
    });
    return { imported, errors: [] };
  }

  createNote(input: NoteFromTemplateInput, options?: { idempotencyKey?: string }): Note {
    const template = this.get(input.templateId);
    const result = validateTemplateValues(template, input.values ?? {});
    if (!result.ok)
      throw validation("Required template fields are missing or invalid", result.errors);
    return this.notes.create(
      {
        title: input.title ?? template.name,
        markdown: result.markdown,
        templateId: template.id,
        projectId: input.projectId ?? null,
        collectionId: input.collectionId ?? null,
        tags: [...new Set([...template.defaultTags, ...(input.tags ?? [])])],
        properties: result.normalized,
        ...(options?.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : {}),
      },
      { reason: `template:${template.slug}` },
    );
  }
}
