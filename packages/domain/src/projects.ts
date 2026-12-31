import { defaultProjectStatuses } from "@mementos/contracts";
import type {
  BoardView,
  Project,
  ProjectActivity,
  ProjectCreateInput,
  ProjectStatusColumn,
  ProjectUpdateInput,
  PromoteInput,
  Ticket,
  TicketCreateInput,
  TicketListQuery,
  TicketUpdateInput,
} from "@mementos/contracts";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { NotesService } from "./notes.js";

export interface ProjectHooks {
  onTicketDone?: (ticket: Ticket) => void;
}

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToProject(row: Row): Project {
  return {
    id: row.id as string,
    name: row.name as string,
    key: row.key as string,
    description: row.description as string,
    statuses: parseJson<ProjectStatusColumn[]>(row.statuses, defaultProjectStatuses),
    githubRepo: (row.github_repo as string | null) ?? null,
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export function rowToTicket(row: Row): Ticket {
  const github =
    row.github_repo && row.github_number
      ? {
          repo: row.github_repo as string,
          number: row.github_number as number,
          url:
            (row.github_url as string) ??
            `https://github.com/${row.github_repo}/issues/${row.github_number}`,
          state: (row.github_state as "open" | "closed" | null) ?? "open",
          syncedAt: (row.github_synced_at as string) ?? "",
        }
      : null;
  return {
    id: row.id as string,
    projectId: row.project_id as string,
    noteId: row.note_id as string,
    key: row.key as string,
    title: row.title as string,
    kind: row.kind as Ticket["kind"],
    status: row.status as Ticket["status"],
    blocked: Boolean(row.blocked),
    blockedReason: (row.blocked_reason as string | null) ?? null,
    priority: row.priority as Ticket["priority"],
    effort: row.effort as Ticket["effort"],
    labels: parseJson<string[]>(row.labels, []),
    deadline: (row.deadline as string | null) ?? null,
    milestone: (row.milestone as string | null) ?? null,
    github,
    publishedAt: (row.published_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    revision: row.revision as number,
  };
}

export class ProjectsService {
  constructor(
    private readonly ctx: Ctx,
    private readonly notes: NotesService,
    private readonly hooks: ProjectHooks = {},
  ) {}

  createProject(input: ProjectCreateInput): Project {
    return tx(this.ctx.db, () => {
      const clash = this.ctx.db.prepare("SELECT id FROM projects WHERE key = ?").get(input.key) as
        | Row
        | undefined;
      if (clash) {
        throw new DomainError("already_exists", `Project key '${input.key}' is already used`, {
          fields: { key: ["Already in use"] },
        });
      }
      const statuses = input.statuses ?? defaultProjectStatuses;
      this.validateStatuses(statuses);
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "INSERT INTO projects (id, name, key, description, statuses, github_repo, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          id,
          input.name.trim(),
          input.key,
          input.description ?? "",
          JSON.stringify(statuses),
          input.githubRepo ?? null,
          now,
          now,
        );
      return this.getProject(id);
    });
  }

  private validateStatuses(statuses: ProjectStatusColumn[]): void {
    const keys = statuses.map((s) => s.key);
    if (new Set(keys).size !== keys.length)
      throw validation("Status keys must be unique", { statuses: ["Duplicate keys"] });
    if (!keys.includes("done"))
      throw validation("Statuses need a 'done' column", { statuses: ["Missing done column"] });
  }

  getProject(id: string): Project {
    const row = this.ctx.db.prepare("SELECT * FROM projects WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Project", id);
    return rowToProject(row);
  }

  listProjects(query: { limit: number; cursor?: string; archived?: boolean }): {
    items: Project[];
    nextCursor: string | null;
  } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.archived !== undefined) {
      where.push(query.archived ? "archived_at IS NOT NULL" : "archived_at IS NULL");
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
        `SELECT * FROM projects ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToProject);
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

  updateProject(id: string, input: ProjectUpdateInput): Project {
    return tx(this.ctx.db, () => {
      const current = this.getProject(id);
      if (input.key && input.key !== current.key) {
        const clash = this.ctx.db
          .prepare("SELECT id FROM projects WHERE key = ? AND id <> ?")
          .get(input.key, id);
        if (clash)
          throw new DomainError("already_exists", `Project key '${input.key}' is already used`);
      }
      if (input.statuses) this.validateStatuses(input.statuses);
      const next: Project = {
        ...current,
        name: input.name !== undefined ? input.name.trim() : current.name,
        key: input.key !== undefined ? input.key : current.key,
        description: input.description !== undefined ? input.description : current.description,
        statuses: input.statuses !== undefined ? input.statuses : current.statuses,
        githubRepo: input.githubRepo !== undefined ? input.githubRepo : current.githubRepo,
        updatedAt: this.ctx.nowIso(),
      };
      this.ctx.db
        .prepare(
          "UPDATE projects SET name = ?, key = ?, description = ?, statuses = ?, github_repo = ?, updated_at = ? WHERE id = ?",
        )
        .run(
          next.name,
          next.key,
          next.description,
          JSON.stringify(next.statuses),
          next.githubRepo,
          next.updatedAt,
          id,
        );
      return next;
    });
  }

  archiveProject(id: string): Project {
    return tx(this.ctx.db, () => {
      const current = this.getProject(id);
      if (current.archivedAt) return current;
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare("UPDATE projects SET archived_at = ?, updated_at = ? WHERE id = ?")
        .run(now, now, id);
      return this.getProject(id);
    });
  }

  private nextTicketKey(project: Project): string {
    const rows = this.ctx.db
      .prepare("SELECT key FROM tickets WHERE project_id = ?")
      .all(project.id) as { key: string }[];
    let max = 0;
    for (const row of rows) {
      const match = /-(\d+)$/.exec(row.key);
      if (match) max = Math.max(max, Number(match[1]));
    }
    return `${project.key}-${max + 1}`;
  }

  createTicket(input: TicketCreateInput, actor = "user"): Ticket {
    return tx(this.ctx.db, () => {
      const project = this.getProject(input.projectId);
      const note = this.notes.create(
        { title: input.title, markdown: "", projectId: project.id },
        { reason: "ticket-create" },
      );
      const now = this.ctx.nowIso();
      const id = this.ctx.id();
      const status = input.status ?? "backlog";
      this.ctx.db
        .prepare(
          `INSERT INTO tickets (id, project_id, note_id, key, title, kind, status, blocked, blocked_reason, priority, effort, labels, deadline, milestone, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          id,
          project.id,
          note.id,
          this.nextTicketKey(project),
          input.title,
          input.kind ?? "task",
          status,
          input.blocked ? 1 : 0,
          input.blockedReason ?? null,
          input.priority ?? "M",
          input.effort ?? "M",
          JSON.stringify(input.labels ?? []),
          input.deadline ?? null,
          input.milestone ?? null,
          now,
          now,
        );
      this.notes.setCapabilities(note.id, ["ticket"]);
      this.activity(project.id, id, note.id, actor, "ticket.created", `${id} created in ${status}`);
      const ticket = this.getTicket(id);
      if (ticket.status === "done") this.hooks.onTicketDone?.(ticket);
      return ticket;
    });
  }

  getTicket(id: string): Ticket {
    const row = this.ctx.db.prepare("SELECT * FROM tickets WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Ticket", id);
    return rowToTicket(row);
  }

  getTicketByNote(noteId: string): Ticket | null {
    const row = this.ctx.db.prepare("SELECT * FROM tickets WHERE note_id = ?").get(noteId) as
      | Row
      | undefined;
    return row ? rowToTicket(row) : null;
  }

  listTickets(query: TicketListQuery): { items: Ticket[]; nextCursor: string | null } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.projectId) {
      where.push("project_id = ?");
      params.push(query.projectId);
    }
    if (query.status) {
      where.push("status = ?");
      params.push(query.status);
    }
    if (query.blocked !== undefined) {
      where.push("blocked = ?");
      params.push(query.blocked ? 1 : 0);
    }
    if (query.kind) {
      where.push("kind = ?");
      params.push(query.kind);
    }
    if (query.label) {
      where.push("EXISTS (SELECT 1 FROM json_each(tickets.labels) WHERE json_each.value = ?)");
      params.push(query.label);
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
        `SELECT * FROM tickets ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToTicket);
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

  updateTicket(id: string, input: TicketUpdateInput, actor = "user"): Ticket {
    return tx(this.ctx.db, () => {
      const current = this.getTicket(id);
      if (current.revision !== input.expectedRevision) {
        throw new DomainError("revision_conflict", `Ticket ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${current.revision}`,
            ],
          },
          current,
        });
      }
      if (input.status !== undefined) {
        const project = this.getProject(current.projectId);
        if (!project.statuses.some((s) => s.key === input.status)) {
          throw validation(
            `Status '${input.status}' is not configured for project ${project.key}`,
            { status: ["Unknown status"] },
          );
        }
      }
      const next: Ticket = {
        ...current,
        title: input.title !== undefined ? input.title : current.title,
        status: input.status !== undefined ? input.status : current.status,
        blocked: input.blocked !== undefined ? input.blocked : current.blocked,
        blockedReason:
          input.blockedReason !== undefined ? input.blockedReason : current.blockedReason,
        priority: input.priority !== undefined ? input.priority : current.priority,
        effort: input.effort !== undefined ? input.effort : current.effort,
        labels: input.labels !== undefined ? input.labels : current.labels,
        deadline: input.deadline !== undefined ? input.deadline : current.deadline,
        milestone: input.milestone !== undefined ? input.milestone : current.milestone,
        projectId: input.projectId !== undefined ? input.projectId : current.projectId,
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      if (input.projectId !== undefined && input.projectId !== current.projectId) {
        next.key = this.nextTicketKey(this.getProject(input.projectId));
      }
      this.ctx.db
        .prepare(
          `UPDATE tickets SET project_id = ?, key = ?, title = ?, status = ?, blocked = ?, blocked_reason = ?, priority = ?, effort = ?, labels = ?, deadline = ?, milestone = ?, revision = ?, updated_at = ? WHERE id = ?`,
        )
        .run(
          next.projectId,
          next.key,
          next.title,
          next.status,
          next.blocked ? 1 : 0,
          next.blockedReason,
          next.priority,
          next.effort,
          JSON.stringify(next.labels),
          next.deadline,
          next.milestone,
          next.revision,
          next.updatedAt,
          id,
        );
      if (next.title !== current.title) {
        const note = this.notes.get(current.noteId);
        this.notes.update(note.id, { expectedRevision: note.revision, title: next.title });
      }
      if (next.status !== current.status) {
        this.activity(
          current.projectId,
          id,
          current.noteId,
          actor,
          "ticket.status_changed",
          `${current.status} -> ${next.status}`,
        );
        if (next.status === "done" && current.status !== "done") {
          this.hooks.onTicketDone?.(next);
        }
      }
      if (next.blocked !== current.blocked) {
        this.activity(
          current.projectId,
          id,
          current.noteId,
          actor,
          "ticket.blocked_changed",
          next.blocked ? `blocked: ${next.blockedReason ?? ""}` : "unblocked",
        );
      }
      return next;
    });
  }

  board(projectId: string): BoardView {
    const project = this.getProject(projectId);
    const rows = this.ctx.db
      .prepare("SELECT * FROM tickets WHERE project_id = ? ORDER BY created_at ASC")
      .all(projectId) as Row[];
    const tickets = rows.map(rowToTicket);
    const columns = project.statuses.map((status) => {
      const inColumn = tickets.filter((t) => t.status === status.key);
      return {
        key: status.key,
        name: status.name,
        wipLimit: status.wipLimit,
        wipCount: inColumn.length,
        wipExceeded: status.wipLimit !== null && inColumn.length > status.wipLimit,
        tickets: inColumn,
      };
    });
    return { project, columns, blocked: tickets.filter((t) => t.blocked) };
  }

  /** PROJ-02: promote an existing note into a ticket without copying or losing its body. */
  promoteNote(noteId: string, input: PromoteInput, actor = "user"): Ticket {
    return tx(this.ctx.db, () => {
      const note = this.notes.get(noteId);
      if (note.state !== "active")
        throw new DomainError("conflict", "Only active notes can be promoted");
      if (input.expectedRevision !== undefined && input.expectedRevision !== note.revision) {
        throw new DomainError(
          "revision_conflict",
          `Note ${noteId} was modified by another writer`,
          {
            fields: {
              expectedRevision: [
                `Expected revision ${input.expectedRevision} but server has ${note.revision}`,
              ],
            },
            current: note,
          },
        );
      }
      const existing = this.getTicketByNote(noteId);
      if (existing) return existing;
      const projectId = input.projectId ?? note.projectId;
      if (!projectId)
        throw validation("Choose a project to promote this note into", {
          projectId: ["Required when the note has no project"],
        });
      const project = this.getProject(projectId);
      if (input.templateId) {
        const templateRow = this.ctx.db
          .prepare("SELECT id FROM templates WHERE id = ?")
          .get(input.templateId) as Row | undefined;
        if (!templateRow) throw notFound("Template", input.templateId);
      }
      const now = this.ctx.nowIso();
      const id = this.ctx.id();
      const kind = input.kind ?? this.inferKind(input.templateId);
      this.ctx.db
        .prepare(
          `INSERT INTO tickets (id, project_id, note_id, key, title, kind, status, blocked, priority, effort, labels, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, 'backlog', 0, 'M', 'M', ?, ?, ?, 1)`,
        )
        .run(
          id,
          project.id,
          note.id,
          this.nextTicketKey(project),
          note.title,
          kind,
          JSON.stringify(note.tags),
          now,
          now,
        );
      this.notes.setCapabilities(note.id, ["ticket"]);
      if (projectId !== note.projectId) {
        this.notes.update(note.id, { expectedRevision: note.revision, projectId: project.id });
      }
      this.activity(
        project.id,
        id,
        note.id,
        actor,
        "ticket.promoted",
        `Promoted from note ${note.id}`,
      );
      return this.getTicket(id);
    });
  }

  private inferKind(templateId: string | undefined): Ticket["kind"] {
    if (!templateId) return "task";
    const row = this.ctx.db.prepare("SELECT slug FROM templates WHERE id = ?").get(templateId) as
      | Row
      | undefined;
    const slug = (row?.slug as string) ?? "";
    if (slug.includes("bug")) return "bug";
    if (slug.includes("feature")) return "feature";
    if (slug.includes("idea")) return "idea";
    return "task";
  }

  activity(
    projectId: string,
    ticketId: string | null,
    noteId: string | null,
    actor: string,
    action: string,
    detail: string,
  ): void {
    this.ctx.db
      .prepare(
        "INSERT INTO project_activity (id, project_id, ticket_id, note_id, actor, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(this.ctx.id(), projectId, ticketId, noteId, actor, action, detail, this.ctx.nowIso());
  }

  listActivity(
    projectId: string,
    limit: number,
    cursor?: string,
  ): { items: ProjectActivity[]; nextCursor: string | null } {
    this.getProject(projectId);
    const params: (string | number)[] = [projectId];
    let cursorClause = "";
    if (cursor) {
      const c = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
        createdAt: string;
        id: string;
      };
      cursorClause = "AND (created_at < ? OR (created_at = ? AND id < ?))";
      params.push(c.createdAt, c.createdAt, c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM project_activity WHERE project_id = ? ${cursorClause} ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items: ProjectActivity[] = page.map((r) => ({
      id: r.id as string,
      projectId: r.project_id as string,
      ticketId: (r.ticket_id as string | null) ?? null,
      noteId: (r.note_id as string | null) ?? null,
      actor: r.actor as string,
      action: r.action as string,
      detail: r.detail as string,
      createdAt: r.created_at as string,
    }));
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

  updateTicketGithub(
    id: string,
    ref: { repo: string; number: number; url: string; state: "open" | "closed"; syncedAt: string },
  ): void {
    this.ctx.db
      .prepare(
        "UPDATE tickets SET github_repo = ?, github_number = ?, github_url = ?, github_state = ?, github_synced_at = ?, updated_at = ? WHERE id = ?",
      )
      .run(ref.repo, ref.number, ref.url, ref.state, ref.syncedAt, this.ctx.nowIso(), id);
  }

  markPublished(id: string): void {
    const now = this.ctx.nowIso();
    this.ctx.db
      .prepare("UPDATE tickets SET published_at = ?, updated_at = ? WHERE id = ?")
      .run(now, now, id);
  }
}
