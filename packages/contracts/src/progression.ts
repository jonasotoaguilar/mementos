import { z } from "zod";
import { idSchema, isoTimestampSchema } from "./common.js";

export const xpSkillSchema = z.enum(["knowledge", "recall", "practice", "craft", "consistency"]);
export type XpSkill = z.infer<typeof xpSkillSchema>;

export const xpEventSchema = z.object({
  id: idSchema,
  skill: xpSkillSchema,
  amount: z.number().int().min(0),
  reason: z.string(),
  sourceType: z.string(),
  sourceId: z.string(),
  idempotencyKey: z.string(),
  metadata: z.record(z.string(), z.unknown()).default({}),
  createdAt: isoTimestampSchema,
});
export type XpEvent = z.infer<typeof xpEventSchema>;
export const xpEventListSchema = z.object({
  items: z.array(xpEventSchema),
  nextCursor: z.string().nullable(),
});

export const skillSummarySchema = z.object({
  skill: xpSkillSchema,
  label: z.string(),
  xp: z.number().int(),
  rank: z.number().int().min(1).max(5),
  rankTitle: z.string(),
  nextRankXp: z.number().int().nullable(),
});
export type SkillSummary = z.infer<typeof skillSummarySchema>;

export const levelSummarySchema = z.object({
  level: z.number().int().min(1),
  rankTitle: z.string(),
  totalXp: z.number().int(),
  xpIntoLevel: z.number().int(),
  xpForNextLevel: z.number().int(),
  progress: z.number().min(0).max(1),
});
export type LevelSummary = z.infer<typeof levelSummarySchema>;

export const achievementSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  unlockedAt: isoTimestampSchema.nullable(),
  progress: z.object({ current: z.number(), target: z.number() }),
});
export type Achievement = z.infer<typeof achievementSchema>;

export const challengeStatusSchema = z.enum([
  "active",
  "completed",
  "dismissed",
  "hidden",
  "expired",
]);
export type ChallengeStatus = z.infer<typeof challengeStatusSchema>;

export const challengeSchema = z.object({
  id: idSchema,
  title: z.string().min(1).max(200),
  goalType: z.enum(["due_cards", "sessions", "tickets_shipped", "custom"]),
  target: z.number().int().min(1),
  progress: z.number().min(0),
  window: z.enum(["day", "week"]),
  status: challengeStatusSchema,
  xpReward: z.number().int().min(0),
  startedAt: isoTimestampSchema,
  expiresAt: isoTimestampSchema,
  completedAt: isoTimestampSchema.nullable(),
});
export type Challenge = z.infer<typeof challengeSchema>;

export const challengeCreateInputSchema = z.object({
  title: z.string().min(1).max(200),
  goalType: z.enum(["due_cards", "sessions", "tickets_shipped", "custom"]),
  target: z.number().int().min(1).max(1000),
  window: z.enum(["day", "week"]),
  template: z.enum(["clear_due_cards", "finish_sessions", "ship_tickets", "custom"]).optional(),
});
export type ChallengeCreateInput = z.infer<typeof challengeCreateInputSchema>;

export const challengeUpdateInputSchema = z.object({
  action: z.enum(["dismiss", "hide"]).optional(),
  progress: z.number().min(0).optional(),
});

export type ChallengeUpdateInput = z.infer<typeof challengeUpdateInputSchema>;
export const profileSchema = z.object({
  displayName: z.string().max(120),
  handle: z.string().max(60),
  birthday: z.string().max(10).nullable(),
  timezone: z.string().max(80),
  bio: z.string().max(1000),
  progressionEnabled: z.boolean(),
  updatedAt: isoTimestampSchema,
});
export type Profile = z.infer<typeof profileSchema>;
export const profileUpdateInputSchema = profileSchema.partial().omit({ updatedAt: true });
export type ProfileUpdateInput = z.infer<typeof profileUpdateInputSchema>;

export const progressionSummarySchema = z.object({
  enabled: z.boolean(),
  level: levelSummarySchema,
  skills: z.array(skillSummarySchema),
  achievements: z.array(achievementSchema),
  challenges: z.array(challengeSchema),
  xpToday: z.number().int(),
  xpThisWeek: z.number().int(),
  ledger: z.object({ items: z.array(xpEventSchema), nextCursor: z.string().nullable() }),
});
export type ProgressionSummary = z.infer<typeof progressionSummarySchema>;

export const xpAwardSchema = z.object({
  skill: xpSkillSchema,
  amount: z.number().int().min(0),
  reason: z.enum([
    "review_rating",
    "review_long_interval",
    "session_completed",
    "planned_session_completed",
    "consistency_return",
    "ticket_done",
    "task_completed",
    "knowledge_milestone",
    "challenge_completed",
  ]),
  sourceType: z.enum(["card", "session", "ticket", "task", "note", "challenge"]),
  sourceId: z.string(),
  idempotencyKey: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type XpAward = z.infer<typeof xpAwardSchema>;
