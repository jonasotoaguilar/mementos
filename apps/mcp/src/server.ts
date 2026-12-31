import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ApiError, type MementosClient } from "@mementos/client";

export type Scope = "read" | "write" | "publish";

export interface McpContext {
  client: MementosClient;
  scopes: Scope[];
}

function ok(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data) }] };
}

function fail(error: unknown) {
  if (error instanceof ApiError) {
    return {
      isError: true,
      content: [
        {
          type: "text" as const,
          text: JSON.stringify({
            error: {
              code: error.code,
              message: error.message,
              fields: error.fields,
              current: error.current,
            },
          }),
        },
      ],
    };
  }
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          error: {
            code: "internal_error",
            message: error instanceof Error ? error.message : String(error),
          },
        }),
      },
    ],
  };
}

export function createMcpServer(ctx: McpContext): McpServer {
  const server = new McpServer({ name: "mementos", version: "0.1.0" });
  const has = (scope: Scope) => ctx.scopes.includes(scope);
  const guard = (scope: Scope) => {
    if (!has(scope)) throw new ApiError(403, "forbidden", `Tool requires the '${scope}' scope`);
  };
  const limit = (n: number | undefined, max = 20) => Math.min(Math.max(n ?? 10, 1), max);

  const register = (
    name: string,
    description: string,
    inputSchema: Record<string, z.ZodTypeAny>,
    handler: (args: any) => Promise<unknown>,
  ) => {
    (server as any).registerTool(name, { description, inputSchema }, async (args: any) => {
      try {
        return ok(await handler(args ?? {}));
      } catch (error) {
        return fail(error);
      }
    });
  };

  register(
    "search",
    "Cross-domain multi-query retrieval across notes, tickets, cards and tasks.",
    {
      queries: z.array(z.string().min(1)).min(1).max(5),
      limit: z.number().int().min(1).max(50).optional(),
      fields: z.array(z.string()).optional(),
      projectId: z.string().optional(),
    },
    async (args) => {
      guard("read");
      const results = [];
      for (const q of args.queries) {
        const res = await ctx.client.search.query({
          q,
          limit: limit(args.limit),
          projectId: args.projectId,
        });
        results.push({ query: q, items: res.items.map((h: any) => pick(h, args.fields)) });
      }
      return { results };
    },
  );

  register(
    "read",
    "Read notes (full or selected sections) or multiple entities by id.",
    {
      ids: z.array(z.string()).min(1).max(20),
      section: z.string().optional(),
      fields: z.array(z.string()).optional(),
    },
    async (args) => {
      guard("read");
      const items = [];
      for (const id of args.ids) {
        const note = await ctx.client.notes.get(id);
        if (args.section) {
          const section = extractSection(
            typeof note?.markdown === "string" ? note.markdown : "",
            args.section,
          );
          if (!section)
            throw new ApiError(
              404,
              "not_found",
              `Section '${args.section}' not found in note ${id}`,
            );
          items.push(
            pick(
              {
                ...note,
                markdown: section.markdown,
                section: section.title,
                sectionId: section.slug,
                sectionTitle: section.title,
              },
              args.fields,
            ),
          );
        } else {
          items.push(pick(note, args.fields));
        }
      }
      return { items };
    },
  );

  register(
    "create",
    "Create a note, ticket, task or flashcard (agent cards stay draft until reviewed).",
    {
      type: z.enum(["note", "ticket", "task", "card"]),
      payload: z.record(z.string(), z.unknown()),
      idempotencyKey: z.string().min(8).optional(),
    },
    async (args) => {
      guard("write");
      const p = args.payload as any;
      if (args.type === "note")
        return ctx.client.notes.create({
          ...p,
          ...(args.idempotencyKey ? { idempotencyKey: args.idempotencyKey } : {}),
        });
      if (args.type === "ticket") return ctx.client.tickets.create(p);
      if (args.type === "task") return ctx.client.planning.createTask(p);
      return ctx.client.study.createCard({ ...p, source: "agent" });
    },
  );

  register(
    "update",
    "Update a note or ticket with revision protection (expectedRevision required).",
    {
      type: z.enum(["note", "ticket", "task", "card"]),
      id: z.string(),
      expectedRevision: z.number().int().min(1),
      patch: z.record(z.string(), z.unknown()),
    },
    async (args) => {
      guard("write");
      const body = { ...args.patch, expectedRevision: args.expectedRevision };
      if (args.type === "note") return ctx.client.notes.update(args.id, body);
      if (args.type === "ticket") return ctx.client.tickets.update(args.id, body);
      if (args.type === "task") return ctx.client.planning.updateTask(args.id, body);
      return ctx.client.study.updateCard(args.id, body);
    },
  );

  register(
    "archive",
    "Archive, trash or restore a note.",
    {
      id: z.string(),
      action: z.enum(["archive", "trash", "restore"]),
    },
    async (args) => {
      guard("write");
      return ctx.client.notes[args.action](args.id);
    },
  );

  register(
    "project",
    "Projects and tickets: list, board, create, promote note, update ticket.",
    {
      action: z.enum(["list", "board", "create", "promote", "update_ticket", "list_tickets"]),
      projectId: z.string().optional(),
      noteId: z.string().optional(),
      ticketId: z.string().optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
    },
    async (args) => {
      if (args.action === "list") {
        guard("read");
        return ctx.client.projects.list();
      }
      if (args.action === "board") {
        guard("read");
        return ctx.client.projects.board(args.projectId);
      }
      if (args.action === "list_tickets") {
        guard("read");
        return ctx.client.tickets.list({ projectId: args.projectId });
      }
      if (args.action === "create") {
        guard("write");
        return ctx.client.projects.create(args.payload);
      }
      if (args.action === "promote") {
        guard("write");
        return ctx.client.notes.promote(args.noteId, args.payload ?? {});
      }
      guard("write");
      return ctx.client.tickets.update(args.ticketId, args.payload);
    },
  );

  register(
    "study",
    "Study: due cards, create card, review, start session, complete session, progress.",
    {
      action: z.enum([
        "due",
        "create_card",
        "review",
        "start_session",
        "complete_session",
        "progress",
      ]),
      cardId: z.string().optional(),
      sessionId: z.string().optional(),
      notebookId: z.string().optional(),
      rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
      idempotencyKey: z.string().optional(),
    },
    async (args) => {
      if (args.action === "due") {
        guard("read");
        return ctx.client.study.cards({
          dueOnly: true,
          notebookId: args.notebookId,
          state: "active",
        });
      }
      if (args.action === "progress") {
        guard("read");
        return ctx.client.study.progress();
      }
      guard("write");
      if (args.action === "create_card")
        return ctx.client.study.createCard({ ...args.payload, source: "agent" });
      if (args.action === "review")
        return ctx.client.study.review(args.cardId, {
          rating: args.rating,
          idempotencyKey: args.idempotencyKey,
        });
      if (args.action === "start_session") return ctx.client.study.createSession(args.payload);
      return ctx.client.study.completeSession(args.sessionId, args.payload ?? { answers: [] });
    },
  );

  register(
    "calendar",
    "Planning: today, calendar range, create/list events and tasks.",
    {
      action: z.enum([
        "today",
        "range",
        "create_event",
        "list_events",
        "create_task",
        "list_tasks",
      ]),
      from: z.string().optional(),
      to: z.string().optional(),
      payload: z.record(z.string(), z.unknown()).optional(),
    },
    async (args) => {
      if (args.action === "today") {
        guard("read");
        return ctx.client.planning.today();
      }
      if (args.action === "range") {
        guard("read");
        return ctx.client.planning.calendar(args.from, args.to);
      }
      if (args.action === "list_events") {
        guard("read");
        return ctx.client.planning.events(args.payload);
      }
      if (args.action === "list_tasks") {
        guard("read");
        return ctx.client.planning.tasks(args.payload);
      }
      guard("write");
      if (args.action === "create_event") return ctx.client.planning.createEvent(args.payload);
      return ctx.client.planning.createTask(args.payload);
    },
  );

  register(
    "github",
    "GitHub: templates, import, sync, preview publication, publish selected public content (publish scope + explicit confirm).",
    {
      action: z.enum(["templates", "import", "sync", "preview", "publish"]),
      projectId: z.string().optional(),
      ticketId: z.string().optional(),
      repo: z.string().optional(),
      expectedRevision: z.number().int().min(1).optional(),
      title: z.string().optional(),
      body: z.string().optional(),
      confirm: z.boolean().optional(),
      dryRun: z.boolean().optional(),
      idempotencyKey: z.string().optional(),
    },
    async (args) => {
      if (args.action === "templates") {
        guard("read");
        return ctx.client.integrations.githubTemplates(args.repo);
      }
      if (args.action === "import") {
        guard("publish");
        return ctx.client.integrations.githubImport(
          { repo: args.repo, dryRun: args.dryRun },
          args.projectId,
        );
      }
      if (args.action === "sync") {
        guard("publish");
        return ctx.client.integrations.githubSync({ repo: args.repo, dryRun: args.dryRun });
      }
      if (args.action === "preview") {
        guard("read");
        return ctx.client.tickets.previewPublish(args.ticketId, {
          title: args.title,
          body: args.body,
        });
      }
      guard("publish");
      return ctx.client.tickets.publish(args.ticketId, {
        expectedRevision: args.expectedRevision,
        title: args.title,
        body: args.body ?? "",
        confirm: Boolean(args.confirm),
        dryRun: Boolean(args.dryRun),
        idempotencyKey: args.idempotencyKey,
      });
    },
  );

  return server;
}

export function slugifyHeading(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Extract one markdown section (heading line plus body until a heading of level <= its own). */
export function extractSection(
  markdown: string,
  section: string,
): { title: string; slug: string; level: number; markdown: string } | null {
  const wanted = section
    .trim()
    .replace(/^#+\s*/, "")
    .toLowerCase();
  const wantedSlug = slugifyHeading(section);
  const lines = markdown.split(/\r?\n/);
  const headings: { index: number; level: number; title: string }[] = [];
  lines.forEach((line, index) => {
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match) headings.push({ index, level: match[1]!.length, title: match[2]!.trim() });
  });
  const found = headings.find(
    (h) => h.title.toLowerCase() === wanted || slugifyHeading(h.title) === wantedSlug,
  );
  if (!found) return null;
  const next = headings.find((h) => h.index > found.index && h.level <= found.level);
  const end = next ? next.index : lines.length;
  return {
    title: found.title,
    slug: slugifyHeading(found.title),
    level: found.level,
    markdown: lines.slice(found.index, end).join("\n").trim(),
  };
}

function pick(obj: any, fields: string[] | undefined): any {
  if (!fields || fields.length === 0 || obj === null || typeof obj !== "object") return obj;
  const out: Record<string, unknown> = {};
  for (const field of fields) if (field in obj) out[field] = obj[field];
  return out;
}
