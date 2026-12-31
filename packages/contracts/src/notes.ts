import { z } from "zod";
import {
  queryBoolean,
  expectedRevisionSchema,
  idSchema,
  idempotencyKeySchema,
  isoTimestampSchema,
  paginatedSchema,
  paginationQuerySchema,
} from "./common.js";

/* ------------------------------------------------------------------ notes */

export const noteStateSchema = z.enum(["active", "archived", "trash"]);
export type NoteState = z.infer<typeof noteStateSchema>;

export const noteCapabilitySchema = z.enum(["ticket", "task", "flashcard", "event"]);
export type NoteCapability = z.infer<typeof noteCapabilitySchema>;

export const noteSchema = z.object({
  id: idSchema,
  title: z.string(),
  markdown: z.string(),
  excerpt: z.string(),
  state: noteStateSchema,
  favorite: z.boolean(),
  tags: z.array(z.string()),
  projectId: idSchema.nullable(),
  collectionId: idSchema.nullable(),
  templateId: idSchema.nullable(),
  capabilities: z.array(noteCapabilitySchema),
  properties: z.record(z.string(), z.unknown()),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  revision: z.number().int().min(1),
  archivedAt: isoTimestampSchema.nullable(),
  trashedAt: isoTimestampSchema.nullable(),
});
export type Note = z.infer<typeof noteSchema>;

export const noteCreateInputSchema = z.object({
  title: z.string().max(300).optional(),
  markdown: z.string().max(2_000_000).optional(),
  projectId: idSchema.nullable().optional(),
  collectionId: idSchema.nullable().optional(),
  tags: z.array(z.string().min(1).max(60)).max(50).optional(),
  templateId: idSchema.nullable().optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
  favorite: z.boolean().optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});
export type NoteCreateInput = z.infer<typeof noteCreateInputSchema>;

export const noteCaptureInputSchema = noteCreateInputSchema.extend({
  markdown: z.string().min(1).max(2_000_000),
});
export type NoteCaptureInput = z.infer<typeof noteCaptureInputSchema>;

export const noteUpdateInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  title: z.string().max(300).optional(),
  markdown: z.string().max(2_000_000).optional(),
  tags: z.array(z.string().min(1).max(60)).max(50).optional(),
  projectId: idSchema.nullable().optional(),
  collectionId: idSchema.nullable().optional(),
  favorite: z.boolean().optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
});
export type NoteUpdateInput = z.infer<typeof noteUpdateInputSchema>;

export const noteListQuerySchema = paginationQuerySchema.extend({
  state: noteStateSchema.optional(),
  projectId: idSchema.optional(),
  collectionId: idSchema.optional(),
  tag: z.string().max(60).optional(),
  favorite: queryBoolean.optional(),
  capability: noteCapabilitySchema.optional(),
  includeAllStates: queryBoolean.optional(),
  sort: z.enum(["recent", "title", "updated"]).optional(),
});
export type NoteListQuery = z.infer<typeof noteListQuerySchema>;

export const noteListSchema = paginatedSchema(noteSchema);

export const noteRevisionSchema = z.object({
  id: idSchema,
  noteId: idSchema,
  revision: z.number().int().min(1),
  title: z.string(),
  markdown: z.string(),
  tags: z.array(z.string()),
  properties: z.record(z.string(), z.unknown()),
  reason: z.string(),
  createdAt: isoTimestampSchema,
});
export type NoteRevision = z.infer<typeof noteRevisionSchema>;

export const revisionRestoreInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  idempotencyKey: idempotencyKeySchema.optional(),
});
export type RevisionRestoreInput = z.infer<typeof revisionRestoreInputSchema>;

export const noteRevisionListSchema = paginatedSchema(noteRevisionSchema);

export const backlinkSchema = z.object({
  noteId: idSchema,
  title: z.string(),
  excerpt: z.string(),
});
export type Backlink = z.infer<typeof backlinkSchema>;

export const backlinksSchema = paginatedSchema(backlinkSchema);

export const noteExportSchema = z.object({
  filename: z.string(),
  markdown: z.string(),
  title: z.string(),
  noteId: idSchema,
  exportedAt: isoTimestampSchema,
});
export type NoteExport = z.infer<typeof noteExportSchema>;

export const deleteQuerySchema = z.object({
  confirm: queryBoolean.optional(),
  expectedRevision: z.coerce.number().int().min(1).optional(),
});
export type DeleteQuery = z.infer<typeof deleteQuerySchema>;

/* ------------------------------------------------------------ collections */

export const collectionSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  parentId: idSchema.nullable(),
  sortOrder: z.number().int(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type Collection = z.infer<typeof collectionSchema>;

export const collectionCreateInputSchema = z.object({
  name: z.string().min(1).max(120),
  parentId: idSchema.nullable().optional(),
  sortOrder: z.number().int().optional(),
});
export type CollectionCreateInput = z.infer<typeof collectionCreateInputSchema>;

export const collectionUpdateInputSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  parentId: idSchema.nullable().optional(),
  sortOrder: z.number().int().optional(),
});
export type CollectionUpdateInput = z.infer<typeof collectionUpdateInputSchema>;

export interface CollectionNode {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  children: CollectionNode[];
}
export const collectionNodeSchema: z.ZodType<CollectionNode> = z.lazy(() =>
  collectionSchema.extend({ children: z.array(collectionNodeSchema) }),
);
export const collectionListSchema = z.array(collectionNodeSchema);

/* ---------------------------------------------------------------- tags */

export const tagCountSchema = z.object({ tag: z.string(), count: z.number().int() });
export type TagCount = z.infer<typeof tagCountSchema>;
export const tagListSchema = z.array(tagCountSchema);

/* -------------------------------------------------------------- templates */

export const templateFieldTypeSchema = z.enum([
  "text",
  "number",
  "date",
  "select",
  "boolean",
  "markdown",
]);
export type TemplateFieldType = z.infer<typeof templateFieldTypeSchema>;

export const templateFieldSchema = z.object({
  key: z.string().min(1).max(60),
  label: z.string().min(1).max(120),
  type: templateFieldTypeSchema,
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
  help: z.string().max(300).optional(),
});
export type TemplateField = z.infer<typeof templateFieldSchema>;

export const templateCategorySchema = z.enum([
  "general",
  "personal",
  "projects",
  "technical",
  "research",
  "study",
  "meetings",
  "documentation",
]);
export type TemplateCategory = z.infer<typeof templateCategorySchema>;

export const templateSchema = z.object({
  id: idSchema,
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  category: templateCategorySchema,
  description: z.string().max(500),
  markdown: z.string().max(100_000),
  fields: z.array(templateFieldSchema),
  defaultTags: z.array(z.string()).default([]),
  actions: z.array(z.string()).default([]),
  capabilities: z.array(noteCapabilitySchema).default([]),
  builtIn: z.boolean().default(false),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type Template = z.infer<typeof templateSchema>;

export const templateCreateInputSchema = z.object({
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9][a-z0-9-]*$/, "Use lowercase letters, digits and hyphens"),
  name: z.string().min(1).max(120),
  category: templateCategorySchema,
  description: z.string().max(500).default(""),
  markdown: z.string().max(100_000).default(""),
  fields: z.array(templateFieldSchema).default([]),
  defaultTags: z.array(z.string().min(1).max(60)).default([]),
  actions: z.array(z.string()).default([]),
  capabilities: z.array(noteCapabilitySchema).default([]),
});
export type TemplateCreateInput = z.infer<typeof templateCreateInputSchema>;
export const templateUpdateInputSchema = templateCreateInputSchema.partial();
export type TemplateUpdateInput = z.infer<typeof templateUpdateInputSchema>;

export const templateFromNoteInputSchema = z.object({
  slug: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  category: templateCategorySchema,
  description: z.string().max(500).default(""),
});

export const templateListQuerySchema = z.object({
  category: templateCategorySchema.optional(),
  builtIn: queryBoolean.optional(),
});
export type TemplateListQuery = z.infer<typeof templateListQuerySchema>;

export const templateImportSchema = z.union([
  templateCreateInputSchema,
  z.array(templateCreateInputSchema),
]);

export const noteFromTemplateInputSchema = z.object({
  templateId: idSchema,
  title: z.string().max(300).optional(),
  values: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  projectId: idSchema.nullable().optional(),
  collectionId: idSchema.nullable().optional(),
  tags: z.array(z.string()).optional(),
});

export type NoteFromTemplateInput = z.infer<typeof noteFromTemplateInputSchema>;

/* ------------------------------------------------------------- attachments */

export const attachmentSchema = z.object({
  id: idSchema,
  noteId: idSchema.nullable(),
  filename: z.string().min(1).max(255),
  mime: z.string().min(1).max(150),
  size: z.number().int().min(0),
  sha256: z.string().length(64),
  textExtracted: z.boolean(),
  createdAt: isoTimestampSchema,
});
export type Attachment = z.infer<typeof attachmentSchema>;

export const attachmentListSchema = z.array(attachmentSchema);

export const attachmentTextSchema = z.object({
  attachmentId: idSchema,
  text: z.string(),
  pages: z.array(z.object({ page: z.number().int().min(1), text: z.string() })),
});

/* ----------------------------------------------------------------- search */

export const searchQuerySchema = paginationQuerySchema.extend({
  q: z.string().min(1).max(500),
  projectId: idSchema.optional(),
  collectionId: idSchema.optional(),
  templateId: idSchema.optional(),
  tag: z.string().max(60).optional(),
  state: noteStateSchema.optional(),
  section: z.string().max(120).optional(),
  expandRelations: queryBoolean.optional(),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const searchHitSchema = z.object({
  noteId: idSchema,
  title: z.string(),
  excerpt: z.string(),
  sectionId: z.string().nullable(),
  sectionTitle: z.string().nullable(),
  rank: z.number(),
  updatedAt: isoTimestampSchema,
  state: noteStateSchema,
  projectId: idSchema.nullable(),
  tags: z.array(z.string()),
  links: z.array(idSchema).default([]),
});
export type SearchHit = z.infer<typeof searchHitSchema>;
export const searchResultSchema = paginatedSchema(searchHitSchema);

export const searchRebuildResultSchema = z.object({
  indexed: z.number().int(),
  notes: z.number().int(),
});

/* ----------------------------------------------------- workspace export/import */

export const attachmentExportSchema = attachmentSchema.extend({
  contentBase64: z.string(),
});
export const workspaceExportSchema = z.object({
  version: z.literal(1),
  exportedAt: isoTimestampSchema,
  notes: z.array(noteSchema),
  revisions: z.array(noteRevisionSchema),
  collections: z.array(collectionSchema),
  templates: z.array(templateSchema),
  attachments: z.array(attachmentExportSchema),
  projects: z.array(z.unknown()).default([]),
  tickets: z.array(z.unknown()).default([]),
  tasks: z.array(z.unknown()).default([]),
  events: z.array(z.unknown()).default([]),
  notebooks: z.array(z.unknown()).default([]),
  cards: z.array(z.unknown()).default([]),
  reviewLogs: z.array(z.unknown()).default([]),
  xpEvents: z.array(z.unknown()).default([]),
  profile: z.unknown().nullable().default(null),
  achievements: z.array(z.unknown()).default([]),
  challenges: z.array(z.unknown()).default([]),
  audit: z.array(z.unknown()).default([]),
});
export type WorkspaceExport = z.infer<typeof workspaceExportSchema>;

export const workspaceImportInputSchema = z.object({
  bundle: workspaceExportSchema,
  mode: z.enum(["merge", "replace"]).default("merge"),
});
export type WorkspaceImportInput = z.infer<typeof workspaceImportInputSchema>;

export const workspaceImportResultSchema = z.object({
  imported: z.object({
    notes: z.number().int(),
    revisions: z.number().int(),
    collections: z.number().int(),
    templates: z.number().int(),
    attachments: z.number().int(),
  }),
});
export type WorkspaceImportResult = z.infer<typeof workspaceImportResultSchema>;

export const markdownImportInputSchema = z.object({
  notes: z.array(
    z.object({
      filename: z.string().min(1).max(255),
      markdown: z.string().max(2_000_000),
      tags: z.array(z.string()).optional(),
      collectionId: idSchema.nullable().optional(),
    }),
  ),
});

export const knowledgeMilestoneInputSchema = z.object({
  kind: z.enum(["verified_source", "guide_complete"]),
});
export type KnowledgeMilestoneInput = z.infer<typeof knowledgeMilestoneInputSchema>;

export const cellRunnerSchema = z.enum(["js", "html", "sqlite", "python"]);
export const interactiveCellSchema = z.object({
  index: z.number().int().min(0),
  enabled: z.boolean().default(false),
  runner: cellRunnerSchema,
  timeoutMs: z.number().int().min(100).max(30000).default(5000),
});
export const interactiveCellsSchema = z.array(interactiveCellSchema);
export type InteractiveCell = z.infer<typeof interactiveCellSchema>;
