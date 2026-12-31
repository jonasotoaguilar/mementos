import { z } from "zod";
import {
  expectedRevisionSchema,
  idSchema,
  isoTimestampSchema,
  paginatedSchema,
  paginationQuerySchema,
  queryBoolean,
} from "./common.js";

export const recurrenceSchema = z.object({
  freq: z.enum(["daily", "weekly", "monthly"]),
  interval: z.number().int().min(1).max(365).default(1),
  until: z.string().max(40).nullable().optional(),
});
export type Recurrence = z.infer<typeof recurrenceSchema>;

export const taskSchema = z.object({
  id: idSchema,
  noteId: idSchema.nullable(),
  projectId: idSchema.nullable(),
  title: z.string().min(1).max(300),
  done: z.boolean(),
  dueDate: z.string().max(10).nullable(),
  dueTime: z.string().max(5).nullable(),
  reminderAt: isoTimestampSchema.nullable(),
  syncToCalendar: z.boolean(),
  listId: idSchema.nullable(),
  tags: z.array(z.string()),
  recurrence: recurrenceSchema.nullable(),
  completedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  revision: z.number().int().min(1),
});
export type Task = z.infer<typeof taskSchema>;
export const taskCreateInputSchema = z.object({
  title: z.string().min(1).max(300),
  noteId: idSchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  dueDate: z.string().max(10).nullable().optional(),
  dueTime: z.string().max(5).nullable().optional(),
  reminderAt: isoTimestampSchema.nullable().optional(),
  syncToCalendar: z.boolean().optional(),
  listId: idSchema.nullable().optional(),
  tags: z.array(z.string().min(1).max(40)).optional(),
  recurrence: recurrenceSchema.nullable().optional(),
});
export type TaskCreateInput = z.infer<typeof taskCreateInputSchema>;
export const taskUpdateInputSchema = taskCreateInputSchema.partial().extend({
  expectedRevision: expectedRevisionSchema,
  done: z.boolean().optional(),
});
export type TaskUpdateInput = z.infer<typeof taskUpdateInputSchema>;
export const taskListQuerySchema = paginationQuerySchema.extend({
  done: queryBoolean.optional(),
  dueDate: z.string().max(10).optional(),
  projectId: idSchema.optional(),
  listId: idSchema.optional(),
});
export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
export const taskListSchema = paginatedSchema(taskSchema);

export const checklistItemSchema = z.object({
  id: idSchema,
  text: z.string().min(1).max(300),
  done: z.boolean(),
});
export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const eventSchema = z.object({
  id: idSchema,
  title: z.string().min(1).max(300),
  description: z.string().max(10_000),
  start: isoTimestampSchema,
  end: isoTimestampSchema.nullable(),
  allDay: z.boolean(),
  location: z.string().max(300).nullable(),
  noteId: idSchema.nullable(),
  taskId: idSchema.nullable(),
  source: z.enum(["local", "google"]),
  externalId: z.string().max(300).nullable(),
  googleEventId: z.string().max(300).nullable().default(null),
  googleSyncedAt: isoTimestampSchema.nullable().default(null),
  sourceUpdatedAt: isoTimestampSchema.nullable(),
  createdAt: isoTimestampSchema,
  updatedAt: isoTimestampSchema,
  revision: z.number().int().min(1),
});
export type CalendarEvent = z.infer<typeof eventSchema>;
export const eventCreateInputSchema = z.object({
  title: z.string().min(1).max(300),
  description: z.string().max(10_000).default(""),
  start: isoTimestampSchema,
  end: isoTimestampSchema.nullable().optional(),
  allDay: z.boolean().default(false),
  location: z.string().max(300).nullable().optional(),
  noteId: idSchema.nullable().optional(),
  taskId: idSchema.nullable().optional(),
  recurrence: recurrenceSchema.nullable().optional(),
});
export type EventCreateInput = z.infer<typeof eventCreateInputSchema>;
export const eventUpdateInputSchema = eventCreateInputSchema.partial().extend({
  expectedRevision: expectedRevisionSchema,
});
export type EventUpdateInput = z.infer<typeof eventUpdateInputSchema>;
export const eventListQuerySchema = paginationQuerySchema.extend({
  from: isoTimestampSchema.optional(),
  to: isoTimestampSchema.optional(),
  noteId: idSchema.optional(),
});
export type EventListQuery = z.infer<typeof eventListQuerySchema>;
export const eventListSchema = paginatedSchema(eventSchema);

export const calendarItemTypeSchema = z.enum(["event", "task", "study", "deadline"]);

export const calendarDaySchema = z.object({
  date: z.string(),
  items: z.array(
    z.object({
      type: calendarItemTypeSchema,
      id: idSchema,
      title: z.string(),
      time: z.string().nullable(),
      allDay: z.boolean().default(false),
      source: z.string().nullable().default(null),
      noteId: idSchema.nullable().default(null),
      done: z.boolean().optional(),
    }),
  ),
});
export type CalendarDay = z.infer<typeof calendarDaySchema>;

export const calendarViewSchema = z.object({
  from: z.string(),
  to: z.string(),
  days: z.array(calendarDaySchema),
});
export type CalendarView = z.infer<typeof calendarViewSchema>;

export const todayViewSchema = z.object({
  date: z.string(),
  tasks: z.array(taskSchema),
  reminders: z.array(taskSchema),
  events: z.array(eventSchema),
  dueReviews: z.number().int(),
  recentNotes: z.array(
    z.object({ id: idSchema, title: z.string(), updatedAt: isoTimestampSchema }),
  ),
});
export type TodayView = z.infer<typeof todayViewSchema>;

/* ---------------------------------------------------- google calendar sync */

export const googleCalendarConnectionSchema = z.object({
  connected: z.boolean(),
  calendarId: z.string().nullable(),
  syncToken: z.string().nullable(),
  lastSyncAt: isoTimestampSchema.nullable(),
  lastError: z.string().nullable(),
  status: z.enum(["idle", "syncing", "error", "needs_reauth"]),
});
export type GoogleCalendarConnection = z.infer<typeof googleCalendarConnectionSchema>;

export const googleCalendarConnectInputSchema = z.object({
  calendarId: z.string().max(300).default("primary"),
  accessToken: z.string().min(8).max(5000),
  refreshToken: z.string().max(5000).optional(),
});
export const googleCalendarSyncInputSchema = z.object({ dryRun: z.boolean().optional() });
export const googleCalendarSyncResultSchema = z.object({
  imported: z.number().int(),
  updated: z.number().int(),
  removed: z.number().int(),
  status: googleCalendarConnectionSchema,
  errors: z.array(z.string()),
});

export const googleOAuthExchangeInputSchema = z.object({
  code: z.string().min(4),
  codeVerifier: z.string().min(20),
  redirectUri: z.string().min(4),
  calendarId: z.string().max(300).default("primary"),
  clientId: z.string().min(4).optional(),
  clientSecret: z.string().optional(),
});
export const googleEventPushInputSchema = z.object({
  expectedRevision: expectedRevisionSchema,
  dryRun: z.boolean().optional(),
});
export type GoogleEventPushInput = z.infer<typeof googleEventPushInputSchema>;
export const googleEventPushResultSchema = z.object({
  event: eventSchema,
  googleEventId: z.string().max(300).nullable(),
  dryRun: z.boolean(),
});
export type GoogleEventPushResult = z.infer<typeof googleEventPushResultSchema>;

export const googleOAuthExchangeResultSchema = z.object({
  connection: googleCalendarConnectionSchema,
  tokens: z.object({ hasAccessToken: z.literal(true), hasRefreshToken: z.boolean() }),
});
