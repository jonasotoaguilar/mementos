import type {
  CalendarDay,
  CalendarEvent,
  CalendarView,
  EventCreateInput,
  EventListQuery,
  EventUpdateInput,
  Recurrence,
  Task,
  TaskCreateInput,
  TaskListQuery,
  TaskUpdateInput,
  TodayView,
} from "@mementos/contracts";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { NotesService } from "./notes.js";
import type { ProgressionService } from "./progression.js";

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToTask(row: Row): Task {
  return {
    id: row.id as string,
    noteId: (row.note_id as string | null) ?? null,
    projectId: (row.project_id as string | null) ?? null,
    title: row.title as string,
    done: Boolean(row.done),
    dueDate: (row.due_date as string | null) ?? null,
    dueTime: (row.due_time as string | null) ?? null,
    reminderAt: (row.reminder_at as string | null) ?? null,
    syncToCalendar: Boolean(row.sync_to_calendar),
    listId: (row.list_id as string | null) ?? null,
    tags: parseJson<string[]>(row.tags, []),
    recurrence: row.recurrence ? parseJson<Recurrence | null>(row.recurrence, null) : null,
    completedAt: (row.completed_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    revision: row.revision as number,
  };
}

function rowToEvent(row: Row): CalendarEvent {
  return {
    id: row.id as string,
    title: row.title as string,
    description: row.description as string,
    start: row.start as string,
    end: (row.end as string | null) ?? null,
    allDay: Boolean(row.all_day),
    location: (row.location as string | null) ?? null,
    noteId: (row.note_id as string | null) ?? null,
    taskId: (row.task_id as string | null) ?? null,
    source: row.source as CalendarEvent["source"],
    externalId: (row.external_id as string | null) ?? null,
    googleEventId: (row.google_event_id as string | null) ?? null,
    googleSyncedAt: (row.google_synced_at as string | null) ?? null,
    sourceUpdatedAt: (row.source_updated_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    revision: row.revision as number,
  };
}

function dayOf(iso: string): string {
  return iso.slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonths(dateStr: string, months: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const daysInMonth = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, daysInMonth));
  return d.toISOString().slice(0, 10);
}

export function expandOccurrences(
  start: string,
  recurrence: Recurrence | null,
  from: string,
  to: string,
  max = 200,
): string[] {
  const startDay = dayOf(start);
  if (!recurrence) {
    return startDay >= from && startDay <= to ? [start] : [];
  }
  const endDay = recurrence.until ?? to;
  const results: string[] = [];
  let current = startDay;
  let guard = 0;
  while (current <= to && current <= endDay && guard++ < 5000 && results.length < max) {
    if (current >= from) results.push(current);
    if (recurrence.freq === "daily") current = addDays(current, recurrence.interval ?? 1);
    else if (recurrence.freq === "weekly")
      current = addDays(current, 7 * (recurrence.interval ?? 1));
    else current = addMonths(current, recurrence.interval ?? 1);
  }
  return results;
}

export class PlanningService {
  constructor(
    private readonly ctx: Ctx,
    private readonly notes: NotesService,
    private readonly progression: ProgressionService,
  ) {}

  /* -------------------------------------------------------------- tasks */

  createTask(input: TaskCreateInput): Task {
    return tx(this.ctx.db, () => {
      if (input.noteId) this.notes.get(input.noteId);
      if (input.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate)) {
        throw validation("dueDate must use YYYY-MM-DD", { dueDate: ["Use YYYY-MM-DD"] });
      }
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          `INSERT INTO tasks (id, note_id, project_id, title, done, due_date, due_time, reminder_at, sync_to_calendar, list_id, tags, recurrence, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          id,
          input.noteId ?? null,
          input.projectId ?? null,
          input.title.trim(),
          input.dueDate ?? null,
          input.dueTime ?? null,
          input.reminderAt ?? null,
          input.syncToCalendar ? 1 : 0,
          input.listId ?? null,
          JSON.stringify(input.tags ?? []),
          input.recurrence ? JSON.stringify(input.recurrence) : null,
          now,
          now,
        );
      if (input.noteId) this.notes.setCapabilities(input.noteId, ["task"]);
      const task = this.getTask(id);
      if (task.syncToCalendar && task.dueDate) this.syncTaskToCalendar(task);
      return this.getTask(id);
    });
  }

  getTask(id: string): Task {
    const row = this.ctx.db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Row | undefined;
    if (!row) throw notFound("Task", id);
    return rowToTask(row);
  }

  listTasks(query: TaskListQuery): { items: Task[]; nextCursor: string | null } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.done !== undefined) {
      where.push("done = ?");
      params.push(query.done ? 1 : 0);
    }
    if (query.dueDate) {
      where.push("due_date = ?");
      params.push(query.dueDate);
    }
    if (query.projectId) {
      where.push("project_id = ?");
      params.push(query.projectId);
    }
    if (query.listId) {
      where.push("list_id = ?");
      params.push(query.listId);
    }
    if (query.cursor) {
      const c = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")) as {
        createdAt: string;
        id: string;
      };
      where.push("(created_at < ? OR (created_at = ? AND id < ?))");
      params.push(c.createdAt, c.createdAt, c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM tasks ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToTask);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }

  updateTask(id: string, input: TaskUpdateInput): Task {
    return tx(this.ctx.db, () => {
      const current = this.getTask(id);
      if (current.revision !== input.expectedRevision) {
        throw new DomainError("revision_conflict", `Task ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${current.revision}`,
            ],
          },
          current,
        });
      }
      const next: Task = {
        ...current,
        title: input.title !== undefined ? input.title.trim() : current.title,
        done: input.done !== undefined ? input.done : current.done,
        dueDate: input.dueDate !== undefined ? input.dueDate : current.dueDate,
        dueTime: input.dueTime !== undefined ? input.dueTime : current.dueTime,
        reminderAt: input.reminderAt !== undefined ? input.reminderAt : current.reminderAt,
        syncToCalendar:
          input.syncToCalendar !== undefined ? input.syncToCalendar : current.syncToCalendar,
        listId: input.listId !== undefined ? input.listId : current.listId,
        tags: input.tags !== undefined ? input.tags : current.tags,
        recurrence: input.recurrence !== undefined ? input.recurrence : current.recurrence,
        projectId: input.projectId !== undefined ? input.projectId : current.projectId,
        noteId: input.noteId !== undefined ? input.noteId : current.noteId,
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      const becameDone = next.done && !current.done;
      next.completedAt = next.done ? (current.completedAt ?? this.ctx.nowIso()) : null;
      this.ctx.db
        .prepare(
          `UPDATE tasks SET note_id = ?, project_id = ?, title = ?, done = ?, due_date = ?, due_time = ?, reminder_at = ?, sync_to_calendar = ?, list_id = ?, tags = ?, recurrence = ?, completed_at = ?, updated_at = ?, revision = ? WHERE id = ?`,
        )
        .run(
          next.noteId,
          next.projectId,
          next.title,
          next.done ? 1 : 0,
          next.dueDate,
          next.dueTime,
          next.reminderAt,
          next.syncToCalendar ? 1 : 0,
          next.listId,
          JSON.stringify(next.tags),
          next.recurrence ? JSON.stringify(next.recurrence) : null,
          next.completedAt,
          next.updatedAt,
          next.revision,
          id,
        );
      if (becameDone) {
        this.progression.awardTaskCompleted(id);
        if (next.recurrence && next.dueDate) this.spawnNextOccurrence(next);
      }
      if (next.syncToCalendar && next.dueDate) this.syncTaskToCalendar(next);
      else this.removeTaskCalendarEvent(id);
      return this.getTask(id);
    });
  }

  /** Completing a recurring task schedules the next occurrence (PLAN-01). */
  private spawnNextOccurrence(done: Task): void {
    const recurrence = done.recurrence;
    if (!recurrence) return;
    const base = done.dueDate ?? this.ctx.nowIso().slice(0, 10);
    let nextDue: string;
    if (recurrence.freq === "daily") nextDue = addDays(base, recurrence.interval ?? 1);
    else if (recurrence.freq === "weekly") nextDue = addDays(base, 7 * (recurrence.interval ?? 1));
    else nextDue = addMonths(base, recurrence.interval ?? 1);
    if (recurrence.until && nextDue > recurrence.until) return;
    const id = this.ctx.id();
    const now = this.ctx.nowIso();
    this.ctx.db
      .prepare(
        `INSERT INTO tasks (id, note_id, project_id, title, done, due_date, due_time, reminder_at, sync_to_calendar, list_id, tags, recurrence, created_at, updated_at, revision)
         VALUES (?, ?, ?, ?, 0, ?, ?, NULL, ?, ?, ?, ?, ?, ?, 1)`,
      )
      .run(
        id,
        done.noteId,
        done.projectId,
        done.title,
        nextDue,
        done.dueTime,
        done.syncToCalendar ? 1 : 0,
        done.listId,
        JSON.stringify(done.tags),
        JSON.stringify(recurrence),
        now,
        now,
      );
  }

  deleteTask(id: string): { ok: true } {
    return tx(this.ctx.db, () => {
      this.getTask(id);
      this.removeTaskCalendarEvent(id);
      this.ctx.db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
      return { ok: true as const };
    });
  }

  private removeTaskCalendarEvent(taskId: string): void {
    this.ctx.db.prepare("DELETE FROM events WHERE task_id = ? AND source = 'local'").run(taskId);
  }

  private syncTaskToCalendar(task: Task): void {
    const start = task.dueTime
      ? `${task.dueDate}T${task.dueTime.length === 5 ? `${task.dueTime}:00` : task.dueTime}`
      : `${task.dueDate}T09:00:00.000`;
    const existing = this.ctx.db
      .prepare("SELECT * FROM events WHERE task_id = ? AND source = 'local'")
      .get(task.id) as Row | undefined;
    const now = this.ctx.nowIso();
    if (existing) {
      this.ctx.db
        .prepare(
          "UPDATE events SET title = ?, start = ?, all_day = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
        )
        .run(task.title, start, task.dueTime ? 0 : 1, now, existing.id as string);
    } else {
      this.ctx.db
        .prepare(
          `INSERT INTO events (id, title, description, start, end, all_day, note_id, task_id, source, created_at, updated_at, revision)
           VALUES (?, ?, '', ?, NULL, ?, ?, ?, 'local', ?, ?, 1)`,
        )
        .run(
          this.ctx.id(),
          task.title,
          start,
          task.dueTime ? 0 : 1,
          task.noteId,
          task.id,
          now,
          now,
        );
    }
  }

  /* ------------------------------------------------------------- events */

  createEvent(input: EventCreateInput, source: "local" | "google" = "local"): CalendarEvent {
    return tx(this.ctx.db, () => {
      if (input.noteId) this.notes.get(input.noteId);
      const startDate = new Date(input.start);
      if (Number.isNaN(startDate.getTime()))
        throw validation("Event start is not a valid date", { start: ["Invalid date"] });
      if (input.end) {
        const endDate = new Date(input.end);
        if (Number.isNaN(endDate.getTime()) || endDate.getTime() < startDate.getTime()) {
          throw validation("Event end must be after start", { end: ["Invalid date"] });
        }
      }
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          `INSERT INTO events (id, title, description, start, end, all_day, location, note_id, task_id, source, recurrence, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          id,
          input.title.trim(),
          input.description ?? "",
          input.start,
          input.end ?? null,
          input.allDay ? 1 : 0,
          input.location ?? null,
          input.noteId ?? null,
          input.taskId ?? null,
          source,
          input.recurrence ? JSON.stringify(input.recurrence) : null,
          now,
          now,
        );
      return this.getEvent(id);
    });
  }

  getEvent(id: string): CalendarEvent {
    const row = this.ctx.db.prepare("SELECT * FROM events WHERE id = ?").get(id) as Row | undefined;
    if (!row) throw notFound("Event", id);
    return rowToEvent(row);
  }

  eventRecurrence(id: string): Recurrence | null {
    const row = this.ctx.db.prepare("SELECT recurrence FROM events WHERE id = ?").get(id) as
      | Row
      | undefined;
    return row?.recurrence ? parseJson<Recurrence | null>(row.recurrence, null) : null;
  }

  listEvents(query: EventListQuery): { items: CalendarEvent[]; nextCursor: string | null } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.noteId) {
      where.push("note_id = ?");
      params.push(query.noteId);
    }
    if (query.from) {
      where.push("(start >= ? OR end >= ?)");
      params.push(query.from, query.from);
    }
    if (query.to) {
      where.push("start <= ?");
      params.push(query.to);
    }
    if (query.cursor) {
      const c = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")) as {
        createdAt: string;
        id: string;
      };
      where.push("(created_at < ? OR (created_at = ? AND id < ?))");
      params.push(c.createdAt, c.createdAt, c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM events ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY start ASC, id ASC LIMIT ?`,
      )
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToEvent);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }

  updateEvent(id: string, input: EventUpdateInput): CalendarEvent {
    return tx(this.ctx.db, () => {
      const current = this.getEvent(id);
      if (current.revision !== input.expectedRevision) {
        throw new DomainError("revision_conflict", `Event ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${current.revision}`,
            ],
          },
          current,
        });
      }
      const next: CalendarEvent = {
        ...current,
        title: input.title !== undefined ? input.title.trim() : current.title,
        description: input.description !== undefined ? input.description : current.description,
        start: input.start !== undefined ? input.start : current.start,
        end: input.end !== undefined ? input.end : current.end,
        allDay: input.allDay !== undefined ? input.allDay : current.allDay,
        location: input.location !== undefined ? input.location : current.location,
        noteId: input.noteId !== undefined ? input.noteId : current.noteId,
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      this.ctx.db
        .prepare(
          "UPDATE events SET title = ?, description = ?, start = ?, end = ?, all_day = ?, location = ?, note_id = ?, updated_at = ?, revision = ? WHERE id = ?",
        )
        .run(
          next.title,
          next.description,
          next.start,
          next.end,
          next.allDay ? 1 : 0,
          next.location,
          next.noteId,
          next.updatedAt,
          next.revision,
          id,
        );
      return this.getEvent(id);
    });
  }

  deleteEvent(id: string): { ok: true } {
    return tx(this.ctx.db, () => {
      this.getEvent(id);
      this.ctx.db.prepare("DELETE FROM events WHERE id = ?").run(id);
      return { ok: true as const };
    });
  }

  upsertExternalEvent(
    source: "google",
    externalId: string,
    input: {
      title: string;
      description: string;
      start: string;
      end: string | null;
      location: string | null;
      sourceUpdatedAt: string;
    },
  ): "imported" | "updated" | "skipped" {
    return tx(this.ctx.db, () => {
      const existing = this.ctx.db
        .prepare("SELECT * FROM events WHERE source = ? AND external_id = ?")
        .get(source, externalId) as Row | undefined;
      const now = this.ctx.nowIso();
      if (existing) {
        if (String(existing.source_updated_at ?? "") >= input.sourceUpdatedAt) return "skipped";
        this.ctx.db
          .prepare(
            "UPDATE events SET title = ?, description = ?, start = ?, end = ?, location = ?, source_updated_at = ?, updated_at = ?, revision = revision + 1 WHERE id = ?",
          )
          .run(
            input.title,
            input.description,
            input.start,
            input.end,
            input.location,
            input.sourceUpdatedAt,
            now,
            existing.id as string,
          );
        return "updated";
      }
      this.ctx.db
        .prepare(
          `INSERT INTO events (id, title, description, start, end, all_day, location, source, external_id, source_updated_at, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          this.ctx.id(),
          input.title,
          input.description,
          input.start,
          input.end,
          input.location,
          source,
          externalId,
          input.sourceUpdatedAt,
          now,
          now,
        );
      return "imported";
    });
  }

  /* ------------------------------------------------------- aggregations */

  today(now: Date = this.ctx.now()): TodayView {
    const date = now.toISOString().slice(0, 10);
    const taskRows = this.ctx.db
      .prepare("SELECT * FROM tasks ORDER BY done ASC, due_date ASC, created_at ASC")
      .all() as Row[];
    const tasks = taskRows.map(rowToTask);
    const events = this.calendar(date, date).days.flatMap((d) =>
      d.items.filter((i) => i.type === "event").map((i) => this.getEvent(i.id)),
    );
    const dueReviews = (
      this.ctx.db
        .prepare("SELECT COUNT(*) AS c FROM flashcards WHERE state = 'active' AND fsrs_due <= ?")
        .get(now.toISOString()) as { c: number }
    ).c;
    const recentRows = this.ctx.db
      .prepare(
        "SELECT id, title, updated_at FROM notes WHERE state = 'active' ORDER BY updated_at DESC LIMIT 5",
      )
      .all() as Row[];
    return {
      date,
      tasks: tasks.filter((t) => !t.done && (t.dueDate === null || t.dueDate <= date)),
      reminders: tasks.filter(
        (t) => !t.done && t.reminderAt !== null && dayOf(t.reminderAt) <= date,
      ),
      events,
      dueReviews,
      recentNotes: recentRows.map((r) => ({
        id: r.id as string,
        title: r.title as string,
        updatedAt: r.updated_at as string,
      })),
    };
  }

  calendar(from: string, to: string, now: Date = this.ctx.now()): CalendarView {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw validation("from and to must use YYYY-MM-DD", {
        from: ["Use YYYY-MM-DD"],
        to: ["Use YYYY-MM-DD"],
      });
    }
    if (from > to) throw validation("from must be before to", { from: ["Range is inverted"] });
    if (from < "1970-01-01" || to > "2999-12-31") throw validation("Date range is out of bounds");
    const dayCount =
      Math.round(
        (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) /
          86400000,
      ) + 1;
    if (dayCount > 400)
      throw validation("Calendar range cannot exceed 400 days", { to: ["Range too wide"] });

    const days = new Map<string, CalendarDay>();
    for (let i = 0; i < dayCount; i++) {
      const date = addDays(from, i);
      days.set(date, { date, items: [] });
    }

    const eventRows = this.ctx.db.prepare("SELECT * FROM events").all() as Row[];
    for (const row of eventRows) {
      const event = rowToEvent(row);
      const recurrence = row.recurrence ? parseJson<Recurrence | null>(row.recurrence, null) : null;
      const occurrences = expandOccurrences(event.start, recurrence, from, to);
      for (const occurrence of occurrences) {
        const date = dayOf(occurrence);
        const bucket = days.get(date);
        if (!bucket) continue;
        bucket.items.push({
          type: "event",
          id: event.id,
          title: event.title,
          time: event.allDay ? null : occurrence.slice(11, 16),
          allDay: event.allDay,
          source: event.source,
          noteId: event.noteId,
        });
      }
      // Multi-day events that began before the range.
      if (!recurrence && event.end) {
        const startDay = dayOf(event.start);
        const endDay = dayOf(event.end);
        if (startDay < from && endDay >= from) {
          for (const [date, bucket] of days) {
            if (
              date <= endDay &&
              !bucket.items.some((i) => i.type === "event" && i.id === event.id)
            ) {
              bucket.items.push({
                type: "event",
                id: event.id,
                title: event.title,
                time: null,
                allDay: event.allDay,
                source: event.source,
                noteId: event.noteId,
              });
            }
          }
        }
      }
    }

    const taskRows = this.ctx.db
      .prepare("SELECT * FROM tasks WHERE due_date IS NOT NULL")
      .all() as Row[];
    for (const row of taskRows) {
      const task = rowToTask(row);
      const bucket = task.dueDate ? days.get(task.dueDate) : undefined;
      if (!bucket) continue;
      bucket.items.push({
        type: "task",
        id: task.id,
        title: task.title,
        time: task.dueTime,
        allDay: task.dueTime === null,
        source: "local",
        noteId: task.noteId,
        done: task.done,
      });
    }

    const ticketRows = this.ctx.db
      .prepare(
        "SELECT id, title, deadline, note_id FROM tickets WHERE deadline IS NOT NULL AND status <> 'done'",
      )
      .all() as Row[];
    for (const row of ticketRows) {
      const deadline = String(row.deadline);
      const bucket = days.get(deadline.slice(0, 10));
      if (!bucket) continue;
      bucket.items.push({
        type: "deadline",
        id: row.id as string,
        title: row.title as string,
        time: null,
        allDay: true,
        source: "local",
        noteId: (row.note_id as string | null) ?? null,
      });
    }

    const dueReviews = (
      this.ctx.db
        .prepare("SELECT COUNT(*) AS c FROM flashcards WHERE state = 'active' AND fsrs_due <= ?")
        .get(now.toISOString()) as { c: number }
    ).c;
    const todayKey = now.toISOString().slice(0, 10);
    const todayBucket = days.get(todayKey);
    if (todayBucket && dueReviews > 0) {
      todayBucket.items.push({
        type: "study",
        id: "due-reviews",
        title: `STUDY · ${dueReviews} due`,
        time: null,
        allDay: true,
        source: null,
        noteId: null,
      });
    }

    for (const bucket of days.values()) {
      bucket.items.sort((a, b) => {
        const at = a.time ?? "";
        const bt = b.time ?? "";
        if (at !== bt) return at < bt ? -1 : 1;
        return a.title.localeCompare(b.title);
      });
    }

    return { from, to, days: [...days.values()] };
  }
}
