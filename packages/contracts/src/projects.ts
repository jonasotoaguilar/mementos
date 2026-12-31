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

export const ticketStatusKeySchema = z.enum(["backlog", "ready", "in_progress", "review", "done"]);
export type TicketStatusKey = z.infer<typeof ticketStatusKeySchema>;

export const ticketPrioritySchema = z.enum(["S", "M", "L"]);
export type TicketPriority = z.infer<typeof ticketPrioritySchema>;
export const ticketEffortSchema = z.enum(["S", "M", "L"]);
export type TicketEffort = z.infer<typeof ticketEffortSchema>;
export const ticketKindSchema = z.enum(["idea", "feature", "bug", "task", "issue"]);
export type TicketKind = z.infer<typeof ticketKindSchema>;

export const projectStatusColumnSchema = z.object({
  key: ticketStatusKeySchema,
  name: z.string().min(1).max(60),
  wipLimit: z.number().int().min(1).max(99).nullable(),
});
export type ProjectStatusColumn = z.infer<typeof projectStatusColumnSchema>;

export const defaultProjectStatuses: ProjectStatusColumn[] = [
  { key: "backlog", name: "Backlog", wipLimit: null },
  { key: "ready", name: "Ready", wipLimit: 3 },
  { key: "in_progress", name: "In Progress", wipLimit: 3 },
  { key: "review", name: "Review", wipLimit: 3 },
  { key: "done", name: "Done", wipLimit: null },
];

export const projectSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  key: z
    .string()
    .min(1)
    .max(12)
    .regex(/^[A-Z][A-Z0-9]*$/),
  description: z.string().max(2000),
  statuses: z.array(projectStatusColumnSchema).min(2),
  githubRepo: z.string().max(200).nullable(),
  archivedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type Project = z.infer<typeof projectSchema>;

export const projectCreateInputSchema = z.object({
  name: z.string().min(1).max(120),
  key: z
    .string()
    .min(1)
    .max(12)
    .regex(/^[A-Z][A-Z0-9]*$/, "Use uppercase letters and digits, starting with a letter"),
  description: z.string().max(2000).default(""),
  statuses: z.array(projectStatusColumnSchema).min(2).optional(),
  githubRepo: z.string().max(200).nullable().optional(),
});
export type ProjectCreateInput = z.infer<typeof projectCreateInputSchema>;
export const projectUpdateInputSchema = projectCreateInputSchema.partial();
export type ProjectUpdateInput = z.infer<typeof projectUpdateInputSchema>;
export const projectListSchema = paginatedSchema(projectSchema);
export const projectListQuerySchema = paginationQuerySchema.extend({
  archived: queryBoolean.optional(),
});

export const githubRefSchema = z.object({
  repo: z.string(),
  number: z.number().int().positive(),
  url: z.string(),
  state: z.enum(["open", "closed"]).default("open"),
  syncedAt: isoTimestampSchema,
});
export type GithubRef = z.infer<typeof githubRefSchema>;

export const ticketSchema = z.object({
  id: idSchema,
  projectId: idSchema,
  noteId: idSchema,
  key: z.string(),
  title: z.string(),
  kind: ticketKindSchema,
  status: ticketStatusKeySchema,
  blocked: z.boolean(),
  blockedReason: z.string().nullable(),
  priority: ticketPrioritySchema,
  effort: ticketEffortSchema,
  labels: z.array(z.string()),
  deadline: z.string().nullable(),
  milestone: z.string().nullable(),
  github: githubRefSchema.nullable(),
  publishedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  revision: z.number().int().min(1),
});
export type Ticket = z.infer<typeof ticketSchema>;

export const ticketCreateInputSchema = z.object({
  projectId: idSchema,
  title: z.string().min(1).max(300),
  kind: ticketKindSchema.default("task"),
  status: ticketStatusKeySchema.optional(),
  blocked: z.boolean().optional(),
  blockedReason: z.string().max(300).nullable().optional(),
  priority: ticketPrioritySchema.optional(),
  effort: ticketEffortSchema.optional(),
  labels: z.array(z.string().min(1).max(40)).optional(),
  deadline: z.string().max(40).nullable().optional(),
  milestone: z.string().max(120).nullable().optional(),
  expectedRevision: expectedRevisionSchema.optional(),
});
export type TicketCreateInput = z.infer<typeof ticketCreateInputSchema>;

export const ticketUpdateInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  title: z.string().min(1).max(300).optional(),
  status: ticketStatusKeySchema.optional(),
  blocked: z.boolean().optional(),
  blockedReason: z.string().max(300).nullable().optional(),
  priority: ticketPrioritySchema.optional(),
  effort: ticketEffortSchema.optional(),
  labels: z.array(z.string().min(1).max(40)).optional(),
  deadline: z.string().max(40).nullable().optional(),
  milestone: z.string().max(120).nullable().optional(),
  projectId: idSchema.optional(),
});
export type TicketUpdateInput = z.infer<typeof ticketUpdateInputSchema>;

export const ticketListQuerySchema = paginationQuerySchema.extend({
  projectId: idSchema.optional(),
  status: ticketStatusKeySchema.optional(),
  blocked: queryBoolean.optional(),
  label: z.string().max(40).optional(),
  kind: ticketKindSchema.optional(),
});
export type TicketListQuery = z.infer<typeof ticketListQuerySchema>;
export const ticketListSchema = paginatedSchema(ticketSchema);

export const boardColumnSchema = z.object({
  key: ticketStatusKeySchema,
  name: z.string(),
  wipLimit: z.number().int().nullable(),
  wipCount: z.number().int(),
  wipExceeded: z.boolean(),
  tickets: z.array(ticketSchema),
});
export const boardViewSchema = z.object({
  project: projectSchema,
  columns: z.array(boardColumnSchema),
  blocked: z.array(ticketSchema),
});
export type BoardView = z.infer<typeof boardViewSchema>;

export const promoteInputSchema = z.object({
  kind: ticketKindSchema.optional(),
  templateId: idSchema.optional(),
  projectId: idSchema.optional(),
  expectedRevision: expectedRevisionSchema.optional(),
  fields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});
export type PromoteInput = z.infer<typeof promoteInputSchema>;

export const projectActivitySchema = z.object({
  id: idSchema,
  projectId: idSchema,
  ticketId: idSchema.nullable(),
  noteId: idSchema.nullable(),
  actor: z.string(),
  action: z.string(),
  detail: z.string(),
  createdAt: isoTimestampSchema,
});
export type ProjectActivity = z.infer<typeof projectActivitySchema>;
export const projectActivityListSchema = paginatedSchema(projectActivitySchema);

/* ------------------------------------------------------------- github */

export const githubIssueTemplateSchema = z.object({
  name: z.string(),
  about: z.string().default(""),
  title: z.string().default(""),
  labels: z.array(z.string()).default([]),
  bodyMarkdown: z.string().default(""),
  fields: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        label: z.string().default(""),
        required: z.boolean().default(false),
      }),
    )
    .default([]),
  supported: z.boolean(),
  unsupportedFields: z.array(z.string()).default([]),
});
export type GithubIssueTemplate = z.infer<typeof githubIssueTemplateSchema>;

export const githubImportInputSchema = z.object({
  repo: z.string().min(3).max(200),
  dryRun: z.boolean().optional(),
  state: z.enum(["open", "closed", "all"]).default("open"),
});
export type GithubImportInput = z.infer<typeof githubImportInputSchema>;
export const githubImportResultSchema = z.object({
  imported: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  templates: z.array(githubIssueTemplateSchema).default([]),
});

export const githubSyncInputSchema = z.object({
  repo: z.string().min(3).max(200),
  dryRun: z.boolean().optional(),
});
export type GithubSyncInput = z.infer<typeof githubSyncInputSchema>;
export const githubSyncResultSchema = z.object({
  imported: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  errors: z.array(z.string()),
});

export const duplicateCandidateSchema = z.object({
  ticketId: idSchema,
  title: z.string(),
  score: z.number(),
});

export const publishPreviewSchema = z.object({
  ticketId: idSchema,
  title: z.string(),
  body: z.string(),
  duplicateCandidates: z.array(duplicateCandidateSchema),
  warnings: z.array(z.string()),
  privateContentExcluded: z.literal(true),
  ok: z.boolean(),
});
export type PublishPreview = z.infer<typeof publishPreviewSchema>;

export const publishInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  title: z.string().min(1).max(300).optional(),
  body: z.string().max(65_000).optional(),
  repo: z.string().max(200).optional(),
  dryRun: z.boolean().optional(),
  confirm: z.boolean().optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});
export type PublishInput = z.infer<typeof publishInputSchema>;

export const publishResultSchema = z.object({
  dryRun: z.boolean(),
  ticket: ticketSchema,
  github: githubRefSchema.nullable(),
  payload: z.object({ title: z.string(), body: z.string() }),
});
export type PublishResult = z.infer<typeof publishResultSchema>;

export const githubProjectsSyncInputSchema = z.object({
  projectId: idSchema,
  owner: z.string().min(1).max(100),
  projectNumber: z.number().int().min(1),
  dryRun: z.boolean().optional(),
});
export type GithubProjectsSyncInput = z.infer<typeof githubProjectsSyncInputSchema>;
export const githubProjectsSyncResultSchema = z.object({
  updated: z.number().int(),
  skipped: z.number().int(),
  items: z.number().int(),
  errors: z.array(z.string()),
});
