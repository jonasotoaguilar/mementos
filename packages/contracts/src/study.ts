import { z } from "zod";
import {
  expectedRevisionSchema,
  idSchema,
  idempotencyKeySchema,
  isoTimestampSchema,
  paginatedSchema,
  paginationQuerySchema,
  queryBoolean,
} from "./common.js";

export const notebookKindSchema = z.enum([
  "notebook",
  "book",
  "chapter",
  "concept",
  "reference",
  "exercise",
]);
export type NotebookKind = z.infer<typeof notebookKindSchema>;

export const notebookSchema = z.object({
  id: idSchema,
  title: z.string().min(1).max(200),
  kind: notebookKindSchema,
  parentId: idSchema.nullable(),
  noteId: idSchema.nullable(),
  completedAt: isoTimestampSchema.nullable().default(null),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
});
export type Notebook = z.infer<typeof notebookSchema>;
export type NotebookCreateInput = z.infer<typeof notebookCreateInputSchema>;
export const notebookCreateInputSchema = z.object({
  title: z.string().min(1).max(200),
  kind: notebookKindSchema.default("notebook"),
  parentId: idSchema.nullable().optional(),
  noteId: idSchema.nullable().optional(),
});
export const notebookUpdateInputSchema = notebookCreateInputSchema.partial();
export type NotebookUpdateInput = z.infer<typeof notebookUpdateInputSchema>;
export interface NotebookTree {
  id: string;
  completedAt?: string | null;
  title: string;
  kind: NotebookKind;
  parentId: string | null;
  noteId: string | null;
  createdAt: string;
  updatedAt: string;
  children: NotebookTree[];
}
export const notebookTreeSchema: z.ZodType<NotebookTree> = z.lazy(() =>
  notebookSchema.extend({ children: z.array(notebookTreeSchema) }),
);
export const cardStateSchema = z.enum(["draft", "active", "suspended"]);
export type CardState = z.infer<typeof cardStateSchema>;

export const fsrsStateSchema = z.object({
  due: isoTimestampSchema,
  stability: z.number(),
  difficulty: z.number(),
  elapsedDays: z.number(),
  scheduledDays: z.number(),
  reps: z.number().int(),
  lapses: z.number().int(),
  lastReview: isoTimestampSchema.nullable(),
  fsrsState: z.number().int().min(0).max(4),
});
export type FsrsState = z.infer<typeof fsrsStateSchema>;

export const flashcardSchema = z.object({
  id: idSchema,
  notebookId: idSchema.nullable(),
  noteId: idSchema.nullable(),
  front: z.string().min(1),
  back: z.string().min(1),
  state: cardStateSchema,
  sourceRef: z.string().nullable(),
  scheduled: z.number(),
  fsrs: fsrsStateSchema,
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  revision: z.number().int().min(1),
});
export type Flashcard = z.infer<typeof flashcardSchema>;

export const cardCreateInputSchema = z.object({
  notebookId: idSchema.nullable().optional(),
  noteId: idSchema.nullable().optional(),
  front: z.string().min(1).max(10_000),
  back: z.string().min(1).max(10_000),
  state: cardStateSchema.optional(),
  sourceRef: z.string().max(500).nullable().optional(),
  source: z.enum(["manual", "agent", "note"]).default("manual"),
});
export type CardCreateInput = z.infer<typeof cardCreateInputSchema>;
export const cardUpdateInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  front: z.string().min(1).max(10_000).optional(),
  back: z.string().min(1).max(10_000).optional(),
  state: cardStateSchema.optional(),
  notebookId: idSchema.nullable().optional(),
});
export type CardUpdateInput = z.infer<typeof cardUpdateInputSchema>;
export const cardListQuerySchema = paginationQuerySchema.extend({
  notebookId: idSchema.optional(),
  noteId: idSchema.optional(),
  state: cardStateSchema.optional(),
  dueOnly: queryBoolean.optional(),
  asOf: isoTimestampSchema.optional(),
});
export type CardListQuery = z.infer<typeof cardListQuerySchema>;
export const cardListSchema = paginatedSchema(flashcardSchema);

export const ratingSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export type Rating = z.infer<typeof ratingSchema>;

export const reviewInputSchema = z.object({
  rating: ratingSchema,
  reviewedAt: isoTimestampSchema.optional(),
  idempotencyKey: idempotencyKeySchema.optional(),
});
export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const reviewLogSchema = z.object({
  id: idSchema,
  cardId: idSchema,
  rating: ratingSchema,
  stateBefore: z.number().int(),
  scheduledDays: z.number(),
  elapsedDays: z.number(),
  reviewedAt: isoTimestampSchema,
});
export type ReviewLog = z.infer<typeof reviewLogSchema>;

export const reviewResultSchema = z.object({
  card: flashcardSchema,
  log: reviewLogSchema,
  intervalHint: z.object({ rating: ratingSchema, days: z.number(), xp: z.number().int() }),
});

export type ReviewResult = z.infer<typeof reviewResultSchema>;

export const sessionModeSchema = z.enum([
  "review",
  "quiz",
  "free_recall",
  "practice",
  "focus",
  "mixed",
  "exam_simulation",
]);
export type SessionMode = z.infer<typeof sessionModeSchema>;

export const sessionItemSchema = z.object({
  cardId: idSchema,
  position: z.number().int().min(0),
  rating: ratingSchema.nullable(),
  revealed: z.boolean(),
});
export type SessionItem = z.infer<typeof sessionItemSchema>;

export const sessionSchema = z.object({
  id: idSchema,
  mode: sessionModeSchema,
  notebookId: idSchema.nullable(),
  status: z.enum(["active", "completed", "abandoned"]),
  items: z.array(sessionItemSchema),
  startedAt: isoTimestampSchema,
  completedAt: isoTimestampSchema.nullable(),
});
export type StudySession = z.infer<typeof sessionSchema>;

export const sessionCreateInputSchema = z.object({
  mode: sessionModeSchema,
  notebookId: idSchema.nullable().optional(),
  limit: z.number().int().min(1).max(200).optional(),
  cardIds: z.array(idSchema).max(200).optional(),
});
export type SessionCreateInput = z.infer<typeof sessionCreateInputSchema>;

export const sessionAnswerSchema = z.object({
  cardId: idSchema,
  rating: ratingSchema,
  revealed: z.boolean().default(false),
});

export const sessionCompleteInputSchema = z.object({
  expectedRevision: expectedRevisionSchema.optional(),
  answers: z.array(sessionAnswerSchema).default([]),
  idempotencyKey: idempotencyKeySchema.optional(),
});
export type SessionCompleteInput = z.infer<typeof sessionCompleteInputSchema>;

export const sessionResultSchema = z.object({
  session: sessionSchema,
  xpAwarded: z.number().int(),
  progress: z.object({ reviewed: z.number().int(), correct: z.number().int() }),
});

export type SessionResult = z.infer<typeof sessionResultSchema>;

export const studyProgressSchema = z.object({
  totals: z.object({
    cards: z.number().int(),
    active: z.number().int(),
    draft: z.number().int(),
    due: z.number().int(),
    reviews: z.number().int(),
  }),
  byTopic: z.array(
    z.object({
      notebookId: idSchema,
      title: z.string(),
      cards: z.number().int(),
      due: z.number().int(),
      reviews: z.number().int(),
      accuracy: z.number(),
    }),
  ),
});
export type StudyProgress = z.infer<typeof studyProgressSchema>;
