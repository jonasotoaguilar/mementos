import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  agentTokenCreateInputSchema,
  cardCreateInputSchema,
  cardListQuerySchema,
  cardUpdateInputSchema,
  challengeCreateInputSchema,
  challengeUpdateInputSchema,
  collectionCreateInputSchema,
  collectionUpdateInputSchema,
  deleteQuerySchema,
  eventCreateInputSchema,
  eventListQuerySchema,
  eventUpdateInputSchema,
  githubImportInputSchema,
  githubSyncInputSchema,
  githubProjectsSyncInputSchema,
  googleOAuthExchangeInputSchema,
  knowledgeMilestoneInputSchema,
  googleCalendarConnectInputSchema,
  googleCalendarSyncInputSchema,
  googleEventPushInputSchema,
  loginInputSchema,
  markdownImportInputSchema,
  noteCaptureInputSchema,
  noteCreateInputSchema,
  noteFromTemplateInputSchema,
  noteListQuerySchema,
  noteUpdateInputSchema,
  notebookCreateInputSchema,
  notebookUpdateInputSchema,
  paginationQuerySchema,
  projectCreateInputSchema,
  projectUpdateInputSchema,
  profileUpdateInputSchema,
  promoteInputSchema,
  publishInputSchema,
  reviewInputSchema,
  revisionRestoreInputSchema,
  searchQuerySchema,
  sessionCompleteInputSchema,
  sessionCreateInputSchema,
  taskCreateInputSchema,
  taskListQuerySchema,
  taskUpdateInputSchema,
  templateCreateInputSchema,
  templateListQuerySchema,
  templateUpdateInputSchema,
  ticketCreateInputSchema,
  ticketListQuerySchema,
  ticketUpdateInputSchema,
  workspaceImportInputSchema,
  type AgentTokenScope,
  type SessionInfo,
} from "@mementos/contracts";
import {
  DEV_AGENT_TOKEN,
  DEV_USER,
  DomainError,
  createDomain,
  schemaVersion,
  seedDemoData,
  validation,
  type Domain,
} from "@mementos/domain";

export interface BuildAppOptions {
  dbPath?: string;
  uploadsDir?: string;
  logger?: boolean;
  fetchImpl?: typeof fetch;
  config?: {
    githubToken?: string;
    githubBaseUrl?: string;
    googleCalendarBaseUrl?: string;
    googleClientId?: string;
    googleClientSecret?: string;
    googleAuthBaseUrl?: string;
    googleTokenBaseUrl?: string;
    sleep?: (ms: number) => Promise<void>;
  };
  clock?: () => Date;
  id?: () => string;
  webDist?: string;
  /** Opt-in dev/test bootstrap. Defaults to MEMENTOS_DEV_AUTH=1. Never allowed in production. */
  devAuth?: boolean;
  /** Opt-in demo seed data. Defaults to MEMENTOS_SEED_DEMO=1. */
  seedDemo?: boolean;
}

interface AuthCtx {
  kind: "session" | "agent";
  actor: string;
  actorType: "user" | "agent";
  csrf?: string;
  scopes?: AgentTokenScope[];
}

declare module "fastify" {
  interface FastifyRequest {
    authCtx?: AuthCtx;
  }
}

export const SESSION_COOKIE = "mementos_session";

function fieldsFromZod(error: z.ZodError): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_";
    (fields[key] ??= []).push(issue.message);
  }
  return fields;
}

function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.output<T> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    throw new DomainError("validation_error", "Request validation failed", {
      fields: fieldsFromZod(result.error),
    });
  }
  return result.data;
}

export async function buildApp(
  options: BuildAppOptions = {},
): Promise<{ app: FastifyInstance; domain: Domain }> {
  const devAuth = options.devAuth ?? process.env.MEMENTOS_DEV_AUTH === "1";
  const seedDemo = options.seedDemo ?? process.env.MEMENTOS_SEED_DEMO === "1";
  if (devAuth && process.env.NODE_ENV === "production") {
    throw new Error("MEMENTOS_DEV_AUTH cannot be enabled in production");
  }
  const logger = options.logger === false ? false : { level: process.env.LOG_LEVEL ?? "info" };
  const app = Fastify({
    logger,
    genReqId: () =>
      options.id ? `req_${options.id()}` : `req_${Math.random().toString(36).slice(2)}`,
  });
  const domain = createDomain({
    dbPath: options.dbPath ?? process.env.MEMENTOS_DB ?? ".mementos/mementos.db",
    uploadsDir: options.uploadsDir ?? process.env.MEMENTOS_UPLOADS ?? ".mementos/uploads",
    ...(options.clock ? { clock: options.clock } : {}),
    ...(options.id ? { id: options.id } : {}),
    ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
    ...(options.config || process.env.GITHUB_TOKEN
      ? { config: { githubToken: process.env.GITHUB_TOKEN ?? "", ...options.config } }
      : {}),
  });

  domain.templates.ensureSeeded();

  if (devAuth) {
    domain.auth.ensureUser(DEV_USER);
    domain.auth.ensureAgentToken({
      name: "dev-agent",
      token: process.env.MEMENTOS_DEV_TOKEN ?? DEV_AGENT_TOKEN,
      scopes: ["read", "write", "publish"],
    });
  }
  if (seedDemo) {
    const result = seedDemoData(domain);
    app.log.info({ seed: result }, "demo seed");
  }

  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 25 * 1024 * 1024, files: 1 } });

  app.addHook("onRequest", async (req, reply) => {
    reply.header("x-request-id", req.id);
  });

  // Sandboxed cell iframes have an opaque origin; the self-hosted Python runtime needs CORS to load.
  app.addHook("onSend", async (req, reply, payload) => {
    if (req.url.startsWith("/pyodide/")) {
      reply.header("access-control-allow-origin", "*");
      reply.header("cross-origin-resource-policy", "cross-origin");
    }
    return payload;
  });

  app.addHook("preClose", async () => {
    domain.db.close();
  });

  app.setErrorHandler((error: unknown, req, reply) => {
    if (error instanceof DomainError) {
      reply.code(error.status).send({
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
          ...(error.current !== undefined ? { current: error.current } : {}),
          requestId: req.id,
        },
      });
      return;
    }
    const maybeZod = error as { issues?: unknown; statusCode?: number; message?: string };
    if (Array.isArray(maybeZod.issues) && error instanceof z.ZodError) {
      reply.code(422).send({
        error: {
          code: "validation_error",
          message: "Request validation failed",
          fields: fieldsFromZod(error),
          requestId: req.id,
        },
      });
      return;
    }
    const statusCode = typeof maybeZod.statusCode === "number" ? maybeZod.statusCode : 500;
    if (statusCode >= 500) req.log.error({ err: error }, "unhandled error");
    reply.code(statusCode >= 400 && statusCode < 600 ? statusCode : 500).send({
      error: {
        code:
          statusCode === 413
            ? "too_large"
            : statusCode === 415
              ? "unsupported_media_type"
              : statusCode >= 500
                ? "internal_error"
                : "bad_request",
        message: statusCode >= 500 ? "Internal server error" : (maybeZod.message ?? "Bad request"),
        requestId: req.id,
      },
    });
  });

  app.addHook("onResponse", async (req, reply) => {
    const auth = req.authCtx;
    if (!auth) return;
    const write = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    if (!write) return;
    const outcome = reply.statusCode < 400 ? "ok" : "denied";
    if (auth.kind === "agent" || req.url.includes("/publish") || req.url.includes("/google-push")) {
      domain.auth.audit({
        actor: auth.actor,
        actorType: auth.actorType,
        action: `${req.method} ${req.routeOptions.url ?? req.url.split("?")[0]}`,
        targetType: "http",
        targetId: null,
        outcome,
        detail: `${reply.statusCode}`,
      });
    }
  });

  function auth(req: FastifyRequest): AuthCtx | null {
    if (req.authCtx) return req.authCtx;
    const header = req.headers.authorization;
    if (header && header.startsWith("Bearer ")) {
      const token = header.slice("Bearer ".length).trim();
      const verified = domain.auth.verifyAgentToken(token);
      if (!verified) throw new DomainError("unauthorized", "Invalid or revoked agent token");
      req.authCtx = {
        kind: "agent",
        actor: verified.meta.name,
        actorType: "agent",
        scopes: verified.scopes,
      };
      return req.authCtx;
    }
    const cookieToken = req.cookies[SESSION_COOKIE];
    if (cookieToken) {
      const session = domain.auth.authenticateSession(cookieToken);
      if (session) {
        req.authCtx = {
          kind: "session",
          actor: session.user.username,
          actorType: "user",
          csrf: session.csrfToken,
        };
        return req.authCtx;
      }
    }
    return null;
  }

  function guard(mode: "read" | "write" | "publish" | "session" = "read") {
    return async (req: FastifyRequest) => {
      const ctx = auth(req);
      if (!ctx) throw new DomainError("unauthorized", "Authentication required");
      if (mode === "session" && ctx.kind !== "session")
        throw new DomainError("forbidden", "This endpoint requires a user session");
      if (ctx.kind === "agent") {
        const needed: AgentTokenScope[] =
          mode === "publish"
            ? ["read", "write", "publish"]
            : mode === "write"
              ? ["read", "write"]
              : ["read"];
        if (!needed.every((s) => ctx.scopes?.includes(s)))
          throw new DomainError(
            "forbidden",
            `Agent token is missing the required scope (${needed.join(", ")})`,
          );
      }
      if (
        ctx.kind === "session" &&
        mode !== "read" &&
        !["GET", "HEAD", "OPTIONS"].includes(req.method)
      ) {
        const header = req.headers["x-csrf-token"];
        if (typeof header !== "string" || header !== ctx.csrf) {
          throw new DomainError("forbidden", "CSRF token missing or invalid");
        }
      }
    };
  }

  function setSession(reply: FastifyReply, token: string, expiresAt?: string) {
    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.COOKIE_SECURE === "1",
      ...(expiresAt ? { expires: new Date(expiresAt) } : {}),
    });
  }

  /* -------------------------------------------------------------- public */

  app.get("/api/v1/health", async () => ({
    status: "ok",
    version: "0.1.0",
    time: new Date().toISOString(),
    schemaVersion: schemaVersion(domain.db),
  }));

  app.post("/api/v1/auth/bootstrap", async (req, reply) => {
    const body = parse(
      z.object({
        username: z.string().min(1).max(80),
        password: z.string().min(8).max(200),
        displayName: z.string().max(120).optional(),
      }),
      req.body,
    );
    const user = domain.auth.bootstrapUser(body);
    if (!user) throw new DomainError("conflict", "A local user already exists");
    const login = domain.auth.login(body.username, body.password);
    setSession(reply, login.sessionToken, login.expiresAt);
    const info: SessionInfo = { user, csrfToken: login.csrfToken, authMode: "session" };
    return info;
  });

  app.get("/api/v1/auth/config", async (req) => {
    const cookieToken = req.cookies[SESSION_COOKIE];
    const authenticated = Boolean(cookieToken && domain.auth.authenticateSession(cookieToken));
    return { devAuth, userExists: domain.auth.userCount() > 0, authenticated };
  });

  async function devLogin(reply: FastifyReply) {
    if (!devAuth) throw new DomainError("not_found", "Dev login is not available");
    domain.auth.ensureUser(DEV_USER);
    const login = domain.auth.login(DEV_USER.username, DEV_USER.password);
    setSession(reply, login.sessionToken, login.expiresAt);
    const info: SessionInfo = { user: login.user, csrfToken: login.csrfToken, authMode: "session" };
    return info;
  }
  app.post("/api/v1/auth/dev-login", async (_req, reply) => devLogin(reply));
  app.get("/api/v1/auth/dev-login", async (_req, reply) => devLogin(reply));

  app.post("/api/v1/auth/login", async (req, reply) => {
    const body = parse(loginInputSchema, req.body);
    const login = domain.auth.login(body.username, body.password);
    setSession(reply, login.sessionToken, login.expiresAt);
    const info: SessionInfo = { user: login.user, csrfToken: login.csrfToken, authMode: "session" };
    return info;
  });

  app.post("/api/v1/auth/logout", { preHandler: guard("read") }, async (req, reply) => {
    const token = req.cookies[SESSION_COOKIE];
    if (token) domain.auth.logout(token);
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/v1/auth/me", { preHandler: guard("read") }, async (req) => {
    const ctx = auth(req)!;
    if (ctx.kind === "agent") {
      const user = domain.auth.getUser();
      if (!user) throw new DomainError("unauthorized", "No local user");
      return { user, csrfToken: "", authMode: "agent_token" };
    }
    const user = domain.auth.getUser();
    if (!user) throw new DomainError("unauthorized", "No local user");
    return { user, csrfToken: ctx.csrf ?? "", authMode: "session" };
  });

  app.get("/api/v1/auth/tokens", { preHandler: guard("session") }, async () =>
    domain.auth.listAgentTokens(),
  );
  app.post("/api/v1/auth/tokens", { preHandler: guard("session") }, async (req) =>
    domain.auth.createAgentToken(parse(agentTokenCreateInputSchema, req.body)),
  );
  app.delete("/api/v1/auth/tokens/:id", { preHandler: guard("session") }, async (req) =>
    domain.auth.revokeAgentToken((req.params as { id: string }).id),
  );
  app.get("/api/v1/audit", { preHandler: guard("session") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.auth.listAudit(q.limit, q.cursor);
  });

  /* --------------------------------------------------------------- notes */

  app.post("/api/v1/notes", { preHandler: guard("write") }, async (req) =>
    domain.notes.create(parse(noteCreateInputSchema, req.body)),
  );
  app.post("/api/v1/notes/capture", { preHandler: guard("write") }, async (req) => {
    const input = parse(noteCaptureInputSchema, req.body);
    const { markdown, ...rest } = input;
    return domain.notes.capture(markdown, rest);
  });
  app.get("/api/v1/notes", { preHandler: guard("read") }, async (req) =>
    domain.notes.list(parse(noteListQuerySchema, req.query)),
  );
  app.get("/api/v1/notes/:id", { preHandler: guard("read") }, async (req) =>
    domain.notes.get((req.params as { id: string }).id),
  );
  app.patch("/api/v1/notes/:id", { preHandler: guard("write") }, async (req) =>
    domain.notes.update((req.params as { id: string }).id, parse(noteUpdateInputSchema, req.body)),
  );
  app.post("/api/v1/notes/:id/archive", { preHandler: guard("write") }, async (req) =>
    domain.notes.archive((req.params as { id: string }).id),
  );
  app.post("/api/v1/notes/:id/trash", { preHandler: guard("write") }, async (req) =>
    domain.notes.trash((req.params as { id: string }).id),
  );
  app.post("/api/v1/notes/:id/restore", { preHandler: guard("write") }, async (req) =>
    domain.notes.restore((req.params as { id: string }).id),
  );
  app.delete("/api/v1/notes/:id", { preHandler: guard("write") }, async (req) =>
    domain.notes.delete((req.params as { id: string }).id, parse(deleteQuerySchema, req.query)),
  );
  app.get("/api/v1/notes/:id/revisions", { preHandler: guard("read") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.notes.revisions((req.params as { id: string }).id, q.limit, q.cursor);
  });
  app.post(
    "/api/v1/notes/:id/revisions/:revisionId/restore",
    { preHandler: guard("write") },
    async (req) => {
      const params = req.params as { id: string; revisionId: string };
      const input = parse(revisionRestoreInputSchema, req.body);
      return domain.notes.restoreRevision(params.id, params.revisionId, input.expectedRevision);
    },
  );
  app.get("/api/v1/notes/:id/export", { preHandler: guard("read") }, async (req) =>
    domain.notes.exportMarkdown((req.params as { id: string }).id),
  );
  app.get("/api/v1/notes/:id/backlinks", { preHandler: guard("read") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.notes.backlinks((req.params as { id: string }).id, q.limit, q.cursor);
  });
  app.post("/api/v1/notes/import-markdown", { preHandler: guard("write") }, async (req) => {
    const input = parse(markdownImportInputSchema, req.body);
    return domain.notes.importMarkdown(input.notes, auth(req)?.actor ?? "user");
  });
  app.post("/api/v1/notes/from-template", { preHandler: guard("write") }, async (req) => {
    const input = parse(noteFromTemplateInputSchema, req.body);
    return domain.templates.createNote(input);
  });
  app.post("/api/v1/notes/:id/promote", { preHandler: guard("write") }, async (req) =>
    domain.projects.promoteNote(
      (req.params as { id: string }).id,
      parse(promoteInputSchema, req.body),
      auth(req)?.actor ?? "user",
    ),
  );

  app.get("/api/v1/notes/:id/attachments", { preHandler: guard("read") }, async (req) =>
    domain.attachments.listForNote((req.params as { id: string }).id),
  );
  app.post("/api/v1/notes/:id/attachments", { preHandler: guard("write") }, async (req) => {
    const file = await req.file();
    if (!file)
      throw new DomainError("bad_request", "A multipart file field named 'file' is required");
    const buffer = await file.toBuffer();
    if (file.file.truncated)
      throw new DomainError("too_large", "Attachment exceeds the 25MB limit");
    const data = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    return domain.attachments.attach((req.params as { id: string }).id, {
      filename: file.filename,
      mime: file.mimetype,
      data,
    });
  });

  /* ------------------------------------------------- collections and tags */

  app.get("/api/v1/collections", { preHandler: guard("read") }, async () =>
    domain.collections.listTree(),
  );
  app.post("/api/v1/collections", { preHandler: guard("write") }, async (req) =>
    domain.collections.create(parse(collectionCreateInputSchema, req.body)),
  );
  app.patch("/api/v1/collections/:id", { preHandler: guard("write") }, async (req) =>
    domain.collections.update(
      (req.params as { id: string }).id,
      parse(collectionUpdateInputSchema, req.body),
    ),
  );
  app.delete("/api/v1/collections/:id", { preHandler: guard("write") }, async (req) =>
    domain.collections.delete((req.params as { id: string }).id),
  );
  app.get("/api/v1/tags", { preHandler: guard("read") }, async () => domain.tags.list());

  /* ----------------------------------------------------------- templates */

  app.get("/api/v1/templates", { preHandler: guard("read") }, async (req) =>
    domain.templates.list(parse(templateListQuerySchema, req.query)),
  );
  app.post("/api/v1/templates", { preHandler: guard("write") }, async (req) =>
    domain.templates.create(parse(templateCreateInputSchema, req.body)),
  );
  app.get("/api/v1/templates/:id", { preHandler: guard("read") }, async (req) =>
    domain.templates.get((req.params as { id: string }).id),
  );
  app.patch("/api/v1/templates/:id", { preHandler: guard("write") }, async (req) =>
    domain.templates.update(
      (req.params as { id: string }).id,
      parse(templateUpdateInputSchema, req.body),
    ),
  );
  app.delete("/api/v1/templates/:id", { preHandler: guard("write") }, async (req) =>
    domain.templates.delete((req.params as { id: string }).id),
  );
  app.get("/api/v1/templates/:id/export", { preHandler: guard("read") }, async (req, reply) => {
    reply.type("application/json");
    return domain.templates.exportTemplate((req.params as { id: string }).id);
  });
  app.post("/api/v1/templates/import", { preHandler: guard("write") }, async (req) => {
    const body = parse(z.object({ json: z.string().min(1) }), req.body);
    return domain.templates.importTemplates(body.json);
  });

  /* --------------------------------------------------------- attachments */

  app.get("/api/v1/attachments/:id", { preHandler: guard("read") }, async (req) =>
    domain.attachments.get((req.params as { id: string }).id),
  );
  app.get("/api/v1/attachments/:id/file", { preHandler: guard("read") }, async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const { attachment, data } = domain.attachments.readFile(id);
    reply.header("content-type", attachment.mime);
    reply.header(
      "content-disposition",
      `attachment; filename="${attachment.filename.replace(/"/g, "")}"`,
    );
    return reply.send(data);
  });
  app.get("/api/v1/attachments/:id/text", { preHandler: guard("read") }, async (req) =>
    domain.attachments.text((req.params as { id: string }).id),
  );
  app.delete("/api/v1/attachments/:id", { preHandler: guard("write") }, async (req) =>
    domain.attachments.delete((req.params as { id: string }).id),
  );

  app.post("/api/v1/notes/:id/knowledge-milestone", { preHandler: guard("write") }, async (req) => {
    const id = (req.params as { id: string }).id;
    const note = domain.notes.get(id);
    if (note.state !== "active")
      throw new DomainError("conflict", "Only active notes can claim knowledge milestones");
    const input = parse(knowledgeMilestoneInputSchema, req.body);
    const event = domain.progression.awardKnowledgeMilestone(input.kind, `note:${id}`);
    return { awarded: event?.amount ?? 0, event };
  });

  /* -------------------------------------------------------------- search */

  app.get("/api/v1/search", { preHandler: guard("read") }, async (req) =>
    domain.search.search(parse(searchQuerySchema, req.query)),
  );
  app.post("/api/v1/search/rebuild", { preHandler: guard("write") }, async () =>
    domain.search.rebuild(),
  );

  /* ------------------------------------------------------------ workspace */

  app.get("/api/v1/export", { preHandler: guard("read") }, async () =>
    domain.backup.exportWorkspace(),
  );
  app.post("/api/v1/import", { preHandler: guard("session") }, async (req) =>
    domain.backup.importWorkspace(parse(workspaceImportInputSchema, req.body)),
  );
  app.post("/api/v1/admin/backup", { preHandler: guard("session") }, async (req) => {
    const body = parse(z.object({ dir: z.string().min(1).max(500) }), req.body);
    return domain.backup.backupTo(body.dir);
  });

  /* ------------------------------------------------------------ projects */

  app.get("/api/v1/projects", { preHandler: guard("read") }, async (req) => {
    const q = parse(
      paginationQuerySchema.extend({ archived: z.coerce.boolean().optional() }),
      req.query,
    );
    return domain.projects.listProjects(q);
  });
  app.post("/api/v1/projects", { preHandler: guard("write") }, async (req) =>
    domain.projects.createProject(parse(projectCreateInputSchema, req.body)),
  );
  app.get("/api/v1/projects/:id", { preHandler: guard("read") }, async (req) =>
    domain.projects.getProject((req.params as { id: string }).id),
  );
  app.patch("/api/v1/projects/:id", { preHandler: guard("write") }, async (req) =>
    domain.projects.updateProject(
      (req.params as { id: string }).id,
      parse(projectUpdateInputSchema, req.body),
    ),
  );
  app.post("/api/v1/projects/:id/archive", { preHandler: guard("write") }, async (req) =>
    domain.projects.archiveProject((req.params as { id: string }).id),
  );
  app.get("/api/v1/projects/:id/board", { preHandler: guard("read") }, async (req) =>
    domain.projects.board((req.params as { id: string }).id),
  );
  app.get("/api/v1/projects/:id/activity", { preHandler: guard("read") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.projects.listActivity((req.params as { id: string }).id, q.limit, q.cursor);
  });
  app.get("/api/v1/projects/:id/tickets", { preHandler: guard("read") }, async (req) => {
    const q = parse(ticketListQuerySchema, {
      ...(req.query as Record<string, unknown>),
      projectId: (req.params as { id: string }).id,
    });
    return domain.projects.listTickets(q);
  });

  app.post("/api/v1/tickets", { preHandler: guard("write") }, async (req) =>
    domain.projects.createTicket(
      parse(ticketCreateInputSchema, req.body),
      auth(req)?.actor ?? "user",
    ),
  );
  app.get("/api/v1/tickets", { preHandler: guard("read") }, async (req) =>
    domain.projects.listTickets(parse(ticketListQuerySchema, req.query)),
  );
  app.get("/api/v1/tickets/:id", { preHandler: guard("read") }, async (req) =>
    domain.projects.getTicket((req.params as { id: string }).id),
  );
  app.patch("/api/v1/tickets/:id", { preHandler: guard("write") }, async (req) =>
    domain.projects.updateTicket(
      (req.params as { id: string }).id,
      parse(ticketUpdateInputSchema, req.body),
      auth(req)?.actor ?? "user",
    ),
  );
  app.post("/api/v1/tickets/:id/publish/preview", { preHandler: guard("read") }, async (req) => {
    const body = parse(
      z.object({ title: z.string().max(300).optional(), body: z.string().max(65_000).optional() }),
      req.body,
    );
    return domain.integrations.previewPublish((req.params as { id: string }).id, body);
  });
  app.post("/api/v1/tickets/:id/publish", { preHandler: guard("publish") }, async (req) =>
    domain.integrations.publish(
      (req.params as { id: string }).id,
      parse(publishInputSchema, req.body),
    ),
  );

  /* --------------------------------------------------------- integrations */

  app.post("/api/v1/integrations/github/import", { preHandler: guard("publish") }, async (req) => {
    const input = parse(githubImportInputSchema, req.body);
    const projectId = (req.query as { projectId?: string }).projectId;
    const result = await domain.integrations.importIssues(input, projectId);
    return result;
  });
  app.post("/api/v1/integrations/github/sync", { preHandler: guard("publish") }, async (req) =>
    domain.integrations.syncGithub(parse(githubSyncInputSchema, req.body)),
  );
  app.post(
    "/api/v1/integrations/github/projects-v2/sync",
    { preHandler: guard("publish") },
    async (req) =>
      domain.integrations.syncGithubProjectsV2(parse(githubProjectsSyncInputSchema, req.body)),
  );
  app.get("/api/v1/integrations/github/templates", { preHandler: guard("read") }, async (req) => {
    const repo = (req.query as { repo?: string }).repo;
    if (!repo) throw validation("repo query parameter is required", { repo: ["Required"] });
    return domain.integrations.fetchIssueTemplates(repo);
  });
  app.post(
    "/api/v1/integrations/google-calendar/connect",
    { preHandler: guard("write") },
    async (req) =>
      domain.integrations.connectGoogleCalendar(parse(googleCalendarConnectInputSchema, req.body)),
  );
  app.get(
    "/api/v1/integrations/google-calendar/connection",
    { preHandler: guard("read") },
    async () => domain.integrations.googleCalendarConnection(),
  );
  app.post(
    "/api/v1/integrations/google-calendar/sync",
    { preHandler: guard("write") },
    async (req) =>
      domain.integrations.syncGoogleCalendar(parse(googleCalendarSyncInputSchema, req.body)),
  );
  app.get(
    "/api/v1/integrations/google-calendar/oauth/url",
    { preHandler: guard("session") },
    async (req) => {
      const q = parse(
        z.object({ redirectUri: z.string().min(4), clientId: z.string().min(4).optional() }),
        req.query,
      );
      return domain.integrations.googleOAuthUrl(q);
    },
  );
  app.post(
    "/api/v1/integrations/google-calendar/oauth/exchange",
    { preHandler: guard("session") },
    async (req) =>
      domain.integrations.googleOAuthExchange(parse(googleOAuthExchangeInputSchema, req.body)),
  );
  app.get("/api/v1/jobs", { preHandler: guard("read") }, async () =>
    domain.integrations.listJobs(),
  );
  app.post("/api/v1/jobs/run", { preHandler: guard("write") }, async () =>
    domain.integrations.runPendingJobs(),
  );

  /* ---------------------------------------------------------- progression */

  app.get("/api/v1/profile", { preHandler: guard("read") }, async () =>
    domain.progression.profile(),
  );
  app.patch("/api/v1/profile", { preHandler: guard("write") }, async (req) =>
    domain.progression.updateProfile(parse(profileUpdateInputSchema, req.body)),
  );
  app.get("/api/v1/progression", { preHandler: guard("read") }, async () =>
    domain.progression.summary(),
  );
  app.get("/api/v1/progression/ledger", { preHandler: guard("read") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.progression.ledger(q.limit, q.cursor);
  });
  app.get("/api/v1/achievements", { preHandler: guard("read") }, async () =>
    domain.progression.achievements(),
  );
  app.get("/api/v1/challenges", { preHandler: guard("read") }, async () =>
    domain.progression.challenges(),
  );
  app.post("/api/v1/challenges", { preHandler: guard("write") }, async (req) =>
    domain.progression.createChallenge(parse(challengeCreateInputSchema, req.body)),
  );
  app.patch("/api/v1/challenges/:id", { preHandler: guard("write") }, async (req) =>
    domain.progression.updateChallenge(
      (req.params as { id: string }).id,
      parse(challengeUpdateInputSchema, req.body),
    ),
  );

  /* ---------------------------------------------------------------- study */

  app.get("/api/v1/notebooks", { preHandler: guard("read") }, async () =>
    domain.study.listNotebooks(),
  );
  app.post("/api/v1/notebooks", { preHandler: guard("write") }, async (req) =>
    domain.study.createNotebook(parse(notebookCreateInputSchema, req.body)),
  );
  app.patch("/api/v1/notebooks/:id", { preHandler: guard("write") }, async (req) =>
    domain.study.updateNotebook(
      (req.params as { id: string }).id,
      parse(notebookUpdateInputSchema, req.body),
    ),
  );
  app.delete("/api/v1/notebooks/:id", { preHandler: guard("write") }, async (req) =>
    domain.study.deleteNotebook((req.params as { id: string }).id),
  );
  app.post("/api/v1/notebooks/:id/complete", { preHandler: guard("write") }, async (req) =>
    domain.study.completeNotebook((req.params as { id: string }).id),
  );

  app.get("/api/v1/cards", { preHandler: guard("read") }, async (req) =>
    domain.study.listCards(parse(cardListQuerySchema, req.query)),
  );
  app.post("/api/v1/cards", { preHandler: guard("write") }, async (req) =>
    domain.study.createCard(parse(cardCreateInputSchema, req.body), {
      actorType: auth(req)?.kind === "agent" ? "agent" : "user",
    }),
  );
  app.patch("/api/v1/cards/:id", { preHandler: guard("write") }, async (req) =>
    domain.study.updateCard(
      (req.params as { id: string }).id,
      parse(cardUpdateInputSchema, req.body),
    ),
  );
  app.post("/api/v1/cards/:id/reviews", { preHandler: guard("write") }, async (req) =>
    domain.study.reviewCard((req.params as { id: string }).id, parse(reviewInputSchema, req.body)),
  );
  app.post("/api/v1/sessions", { preHandler: guard("write") }, async (req) =>
    domain.study.createSession(parse(sessionCreateInputSchema, req.body), {
      actorType: auth(req)?.kind === "agent" ? "agent" : "user",
    }),
  );
  app.get("/api/v1/sessions", { preHandler: guard("read") }, async (req) => {
    const q = parse(paginationQuerySchema, req.query);
    return domain.study.listSessions(q.limit, q.cursor);
  });
  app.get("/api/v1/sessions/:id", { preHandler: guard("read") }, async (req) =>
    domain.study.getSession((req.params as { id: string }).id),
  );
  app.post("/api/v1/sessions/:id/complete", { preHandler: guard("write") }, async (req) =>
    domain.study.completeSession(
      (req.params as { id: string }).id,
      parse(sessionCompleteInputSchema, req.body),
    ),
  );
  app.get("/api/v1/study/progress", { preHandler: guard("read") }, async () =>
    domain.study.progress(),
  );

  /* ------------------------------------------------------------- planning */

  app.get("/api/v1/tasks", { preHandler: guard("read") }, async (req) =>
    domain.planning.listTasks(parse(taskListQuerySchema, req.query)),
  );
  app.post("/api/v1/tasks", { preHandler: guard("write") }, async (req) =>
    domain.planning.createTask(parse(taskCreateInputSchema, req.body)),
  );
  app.patch("/api/v1/tasks/:id", { preHandler: guard("write") }, async (req) =>
    domain.planning.updateTask(
      (req.params as { id: string }).id,
      parse(taskUpdateInputSchema, req.body),
    ),
  );
  app.delete("/api/v1/tasks/:id", { preHandler: guard("write") }, async (req) =>
    domain.planning.deleteTask((req.params as { id: string }).id),
  );

  app.get("/api/v1/events", { preHandler: guard("read") }, async (req) =>
    domain.planning.listEvents(parse(eventListQuerySchema, req.query)),
  );
  app.post("/api/v1/events", { preHandler: guard("write") }, async (req) =>
    domain.planning.createEvent(parse(eventCreateInputSchema, req.body)),
  );
  app.patch("/api/v1/events/:id", { preHandler: guard("write") }, async (req) =>
    domain.planning.updateEvent(
      (req.params as { id: string }).id,
      parse(eventUpdateInputSchema, req.body),
    ),
  );
  app.delete("/api/v1/events/:id", { preHandler: guard("write") }, async (req) =>
    domain.planning.deleteEvent((req.params as { id: string }).id),
  );
  app.post("/api/v1/events/:id/google-push", { preHandler: guard("write") }, async (req) =>
    domain.integrations.pushEventToGoogle(
      (req.params as { id: string }).id,
      parse(googleEventPushInputSchema, req.body),
    ),
  );
  app.get("/api/v1/today", { preHandler: guard("read") }, async () => domain.planning.today());
  app.get("/api/v1/calendar", { preHandler: guard("read") }, async (req) => {
    const q = parse(
      z.object({
        from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      }),
      req.query,
    );
    return domain.planning.calendar(q.from, q.to);
  });

  /* --------------------------------------------------- static web bundle */

  const defaultWebDist = resolve(dirname(fileURLToPath(import.meta.url)), "../../web/dist");
  const webDist = resolve(options.webDist ?? process.env.MEMENTOS_WEB_DIST ?? defaultWebDist);
  if (existsSync(webDist)) {
    await app.register(fastifyStatic, { root: webDist, wildcard: false });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === "GET" && !req.url.startsWith("/api/")) {
        reply.type("text/html").send(readFileSync(join(webDist, "index.html"), "utf8"));
      } else {
        reply
          .code(404)
          .send({ error: { code: "not_found", message: "Route not found", requestId: req.id } });
      }
    });
  } else {
    app.setNotFoundHandler((req, reply) => {
      reply
        .code(404)
        .send({ error: { code: "not_found", message: "Route not found", requestId: req.id } });
    });
  }

  return { app, domain };
}
