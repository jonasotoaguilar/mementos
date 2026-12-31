import type {
  GithubImportInput,
  GithubIssueTemplate,
  GithubSyncInput,
  PublishInput,
  PublishPreview,
  PublishResult,
  Ticket,
} from "@mementos/contracts";
import { DomainError, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { ProjectsService } from "./projects.js";
import type { NotesService } from "./notes.js";
import { createGoogleAuthUrl, createPkcePair, exchangeGoogleCode } from "./oauth.js";
import { randomBytes } from "node:crypto";
import type { PlanningService } from "./planning.js";

/* --------------------------------------------------------- github helpers */

interface HttpResult {
  status: number;
  body: unknown;
  headers: Record<string, string>;
}

async function requestJson(
  ctx: Ctx,
  url: string,
  init: RequestInit & { retries?: number } = {},
): Promise<HttpResult> {
  const retries = init.retries ?? 3;
  let attempt = 0;
  let lastError: unknown;
  while (attempt < retries) {
    attempt += 1;
    try {
      const headers: Record<string, string> = {
        accept: "application/vnd.github+json",
        "user-agent": "mementos",
        ...(init.headers as Record<string, string> | undefined),
      };
      const response = await ctx.fetchImpl(url, { ...init, headers });
      const text = await response.text();
      let body: unknown = null;
      try {
        body = text.length > 0 ? JSON.parse(text) : null;
      } catch {
        body = text;
      }
      const result = {
        status: response.status,
        body,
        headers: Object.fromEntries(response.headers.entries()),
      };
      if (response.status === 429 || response.status >= 500) {
        if (attempt < retries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? retryAfter * 1000 : 100 * 2 ** (attempt - 1);
          await ctx.config.sleep(delay);
          continue;
        }
      }
      return result;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await ctx.config.sleep(100 * 2 ** (attempt - 1));
        continue;
      }
      throw error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("HTTP request failed");
}

function githubHeaders(ctx: Ctx): Record<string, string> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (ctx.config.githubToken) headers.authorization = `Bearer ${ctx.config.githubToken}`;
  return headers;
}

/* ------------------------------------------------------ issue templates */

const SUPPORTED_ISSUE_FORM_FIELD_TYPES = new Set([
  "markdown",
  "input",
  "textarea",
  "dropdown",
  "checkboxes",
]);
const SUPPORTED_FORM_KEYS = new Set([
  "name",
  "description",
  "title",
  "labels",
  "body",
  "assignees",
  "projects",
  "type",
]);

function parseFrontmatter(content: string): { data: Record<string, unknown>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(content);
  if (!match) return { data: {}, body: content };
  const data: Record<string, unknown> = {};
  let currentListKey: string | null = null;
  for (const line of match[1]!.split(/\r?\n/)) {
    if (line.trim().length === 0 || line.trim().startsWith("#")) continue;
    const listMatch = /^\s*-\s+(.*)$/.exec(line);
    if (listMatch && currentListKey) {
      const arr = (data[currentListKey] as unknown[]) ?? [];
      arr.push(listMatch[1]!.trim().replace(/^["']|["']$/g, ""));
      data[currentListKey] = arr;
      continue;
    }
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (kv) {
      const key = kv[1]!;
      const raw = kv[2]!.trim();
      currentListKey = null;
      if (raw === "") {
        currentListKey = key;
        data[key] = [];
      } else if (raw.startsWith("[") && raw.endsWith("]")) {
        const inner = raw.slice(1, -1).trim();
        data[key] =
          inner.length === 0
            ? []
            : inner.split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""));
      } else {
        data[key] = raw.replace(/^["']|["']$/g, "");
      }
    }
  }
  return { data, body: match[2] ?? "" };
}

/** Minimal YAML subset parser for GitHub issue forms (name/description/title/labels/body/fields). */
function parseIssueFormYaml(content: string): {
  data: Record<string, unknown>;
  unsupported: string[];
} {
  const unsupported: string[] = [];
  const result: Record<string, unknown> = {};
  const lines = content.split(/\r?\n/);
  let index = 0;
  const indentOf = (line: string) => line.match(/^\s*/)?.[0].length ?? 0;
  const parseScalar = (raw: string): unknown => {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      const inner = trimmed.slice(1, -1).trim();
      return inner.length === 0
        ? []
        : inner.split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""));
    }
    return trimmed.replace(/^["']|["']$/g, "");
  };
  while (index < lines.length) {
    const line = lines[index]!;
    if (line.trim().length === 0 || line.trim().startsWith("#")) {
      index += 1;
      continue;
    }
    const top = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!top) {
      index += 1;
      continue;
    }
    const key = top[1]!;
    if (!SUPPORTED_FORM_KEYS.has(key)) unsupported.push(`top-level key '${key}'`);
    const rest = top[2]!.trim();
    if (key === "body" && rest === "") {
      index += 1;
      const fields: Record<string, unknown>[] = [];
      let fieldListIndent: number | null = null;
      while (index < lines.length) {
        const itemLine = lines[index]!;
        if (itemLine.trim().length === 0 || itemLine.trim().startsWith("#")) {
          index += 1;
          continue;
        }
        if (!itemLine.trim().startsWith("-") && indentOf(itemLine) === 0) break;
        if (
          itemLine.trim().startsWith("-") &&
          (fieldListIndent === null || indentOf(itemLine) === fieldListIndent)
        ) {
          fieldListIndent = indentOf(itemLine);
          const fieldIndent = fieldListIndent;
          const field: Record<string, unknown> = {};
          const first = /^\s*-\s*([A-Za-z0-9_-]+):\s*(.*)$/.exec(itemLine);
          if (first) field[first[1]!] = parseScalar(first[2]!);
          index += 1;
          while (index < lines.length) {
            const sub = lines[index]!;
            if (sub.trim().length === 0) {
              index += 1;
              continue;
            }
            if (indentOf(sub) <= fieldIndent) break;
            const subMatch = /^\s*([A-Za-z0-9_-]+):\s*(.*)$/.exec(sub);
            if (subMatch) {
              const subKey = subMatch[1]!;
              const subRest = subMatch[2]!.trim();
              if (subRest === "") {
                const nested: Record<string, unknown> = {};
                const subIndent = indentOf(sub);
                index += 1;
                while (index < lines.length) {
                  const childLine = lines[index]!;
                  if (childLine.trim().length === 0) {
                    index += 1;
                    continue;
                  }
                  if (indentOf(childLine) <= subIndent) break;
                  const childMatch = /^\s*([A-Za-z0-9_-]+):\s*(.*)$/.exec(childLine);
                  if (childMatch) {
                    const childKey = childMatch[1]!;
                    const childRest = childMatch[2]!.trim();
                    if (childRest === "") {
                      const list: unknown[] = [];
                      const childIndent = indentOf(childLine);
                      index += 1;
                      while (index < lines.length) {
                        const optionLine = lines[index]!;
                        if (optionLine.trim().length === 0) {
                          index += 1;
                          continue;
                        }
                        const optionMatch = /^(\s*)-\s+(.*)$/.exec(optionLine);
                        if (optionMatch && optionMatch[1]!.length > childIndent) {
                          list.push(parseScalar(optionMatch[2]!));
                          index += 1;
                        } else break;
                      }
                      nested[childKey] = list;
                    } else {
                      nested[childKey] = parseScalar(childRest);
                      index += 1;
                    }
                  } else {
                    index += 1;
                  }
                }
                field[subKey] = nested;
                continue;
              }
              field[subKey] = subRest === "" ? [] : parseScalar(subRest);
            }
            index += 1;
          }
          fields.push(field);
          continue;
        }
        if (indentOf(itemLine) > 0) {
          index += 1;
          continue;
        }
        break;
      }
      result.body = fields;
      continue;
    }
    if (rest === "") {
      const values: unknown[] = [];
      index += 1;
      while (index < lines.length && /^\s*-\s+/.test(lines[index]!)) {
        values.push(parseScalar(lines[index]!.replace(/^\s*-\s+/, "")));
        index += 1;
      }
      result[key] = values;
      continue;
    }
    result[key] = parseScalar(rest);
    index += 1;
  }
  return { data: result, unsupported };
}

export function parseIssueTemplates(
  files: { path: string; content: string }[],
): GithubIssueTemplate[] {
  const templates: GithubIssueTemplate[] = [];
  for (const file of files) {
    if (!file.path.startsWith(".github/ISSUE_TEMPLATE/")) continue;
    if (file.path.toLowerCase().endsWith(".md")) {
      const { data, body } = parseFrontmatter(file.content);
      templates.push({
        name: String(data.name ?? file.path.split("/").pop() ?? "Template"),
        about: String(data.about ?? data.description ?? ""),
        title: String(data.title ?? ""),
        labels: Array.isArray(data.labels)
          ? (data.labels as string[])
          : data.labels
            ? [String(data.labels)]
            : [],
        bodyMarkdown: body,
        fields: [],
        supported: true,
        unsupportedFields: [],
      });
    } else if (/\.ya?ml$/i.test(file.path)) {
      const { data, unsupported } = parseIssueFormYaml(file.content);
      const fieldsRaw = Array.isArray(data.body) ? (data.body as Record<string, unknown>[]) : [];
      const fields: GithubIssueTemplate["fields"] = [];
      const unsupportedFields = [...unsupported];
      for (const raw of fieldsRaw) {
        const type = String(raw.type ?? "");
        const fieldId = String(
          raw.id ??
            (raw.attributes as Record<string, unknown> | undefined)?.label ??
            `field-${fields.length}`,
        );
        if (!SUPPORTED_ISSUE_FORM_FIELD_TYPES.has(type))
          unsupportedFields.push(`field '${fieldId}' type '${type}'`);
        const attrs = (raw.attributes as Record<string, unknown> | undefined) ?? {};
        for (const attrKey of Object.keys(raw)) {
          if (!["type", "id", "attributes", "validations"].includes(attrKey))
            unsupportedFields.push(`field '${fieldId}' key '${attrKey}'`);
        }
        void attrs;
        fields.push({
          id: fieldId,
          type,
          label: String(attrs.label ?? fieldId),
          required: Boolean((raw.validations as Record<string, unknown> | undefined)?.required),
        });
      }
      templates.push({
        name: String(data.name ?? file.path.split("/").pop() ?? "Template"),
        about: String(data.description ?? ""),
        title: String(data.title ?? ""),
        labels: Array.isArray(data.labels) ? (data.labels as string[]) : [],
        bodyMarkdown: "",
        fields,
        supported: unsupportedFields.length === 0,
        unsupportedFields,
      });
    }
  }
  return templates;
}

/* -------------------------------------------------------------- secrets */

const SECRET_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { name: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  {
    name: "generic secret assignment",
    pattern: /\b(password|secret|api[_-]?key|token)\s*[:=]\s*["']?[^\s"']{6,}/i,
  },
];
const PRIVATE_PATH_PATTERNS: { name: string; pattern: RegExp }[] = [
  { name: "absolute home path", pattern: /(?:^|\s)\/(?:home|Users)\/[A-Za-z0-9._-]+\// },
  { name: "dotenv reference", pattern: /(?:^|\s)\.env(?:\.[a-z]+)?\b/ },
  { name: "SSH path", pattern: /(?:^|\s)~?\/?\.ssh\// },
];

export function scanPublicationContent(text: string): string[] {
  const warnings: string[] = [];
  for (const check of SECRET_PATTERNS) {
    if (check.pattern.test(text)) warnings.push(`Possible secret detected: ${check.name}`);
  }
  for (const check of PRIVATE_PATH_PATTERNS) {
    if (check.pattern.test(text)) warnings.push(`Private path detected: ${check.name}`);
  }
  return warnings;
}

export class IntegrationsService {
  constructor(
    private readonly ctx: Ctx,
    private readonly projects: ProjectsService,
    private readonly notes: NotesService,
    private readonly planning: PlanningService,
    private readonly retryDelayMs = 0,
  ) {}

  /* ------------------------------------------------------------- github */

  async fetchIssueTemplates(repo: string, dryRun = false): Promise<GithubIssueTemplate[]> {
    const result = await requestJson(
      this.ctx,
      `${this.ctx.config.githubBaseUrl}/repos/${repo}/contents/.github/ISSUE_TEMPLATE`,
      {
        headers: githubHeaders(this.ctx),
      },
    );
    if (result.status === 404) return [];
    if (result.status === 401)
      throw new DomainError("unauthorized", "GitHub token is missing or expired");
    if (result.status >= 400)
      throw new DomainError("unavailable", `GitHub returned ${result.status}`);
    const listing = Array.isArray(result.body)
      ? (result.body as { path: string; content?: string; encoding?: string }[])
      : [];
    const files: { path: string; content: string }[] = [];
    for (const entry of listing) {
      if (!entry.path || !/\.(md|ya?ml)$/i.test(entry.path)) continue;
      if (entry.content && entry.encoding === "base64") {
        files.push({
          path: entry.path,
          content: Buffer.from(entry.content, "base64").toString("utf8"),
        });
      } else {
        const fileResult = await requestJson(
          this.ctx,
          `${this.ctx.config.githubBaseUrl}/repos/${repo}/contents/${entry.path}`,
          {
            headers: githubHeaders(this.ctx),
          },
        );
        if (fileResult.status >= 400) continue;
        const body = fileResult.body as { content?: string };
        if (body.content)
          files.push({
            path: entry.path,
            content: Buffer.from(body.content, "base64").toString("utf8"),
          });
      }
    }
    void dryRun;
    return parseIssueTemplates(files);
  }

  async importIssues(
    input: GithubImportInput,
    projectId?: string,
  ): Promise<{
    imported: number;
    updated: number;
    skipped: number;
    templates: GithubIssueTemplate[];
  }> {
    const repo = input.repo;
    const project = this.resolveProjectForRepo(repo, projectId);
    const url = `${this.ctx.config.githubBaseUrl}/repos/${repo}/issues?state=${input.state ?? "open"}&per_page=100`;
    const result = await requestJson(this.ctx, url, { headers: githubHeaders(this.ctx) });
    if (result.status === 401)
      throw new DomainError("unauthorized", "GitHub token is missing or expired");
    if (result.status === 403)
      throw new DomainError("forbidden", "GitHub denied access to this repository");
    if (result.status >= 400)
      throw new DomainError("unavailable", `GitHub returned ${result.status}`);
    const issues = (Array.isArray(result.body) ? result.body : []) as GithubIssue[];
    const templates = await this.fetchIssueTemplates(repo, input.dryRun ?? false);
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    for (const issue of issues) {
      if (issue.pull_request) {
        skipped += 1;
        continue;
      }
      if (input.dryRun) {
        const existing = this.findTicketByGithub(repo, issue.number);
        if (existing) updated += 1;
        else imported += 1;
        continue;
      }
      const existing = this.findTicketByGithub(repo, issue.number);
      this.applyGithubIssue(project.id, repo, issue, existing);
      if (existing) updated += 1;
      else imported += 1;
    }
    return { imported, updated, skipped, templates };
  }

  private resolveProjectForRepo(repo: string, projectId?: string) {
    if (projectId) return this.projects.getProject(projectId);
    const row = this.ctx.db
      .prepare("SELECT id FROM projects WHERE github_repo = ? LIMIT 1")
      .get(repo) as Row | undefined;
    if (row) return this.projects.getProject(row.id as string);
    throw validation(`No project is linked to ${repo}`, {
      projectId: ["Link a project to this repository or pass projectId"],
    });
  }

  private findTicketByGithub(repo: string, number: number): Ticket | null {
    const row = this.ctx.db
      .prepare("SELECT id FROM tickets WHERE github_repo = ? AND github_number = ?")
      .get(repo, number) as Row | undefined;
    return row ? this.projects.getTicket(row.id as string) : null;
  }

  private applyGithubIssue(
    projectId: string,
    repo: string,
    issue: GithubIssue,
    existing: Ticket | null,
  ): void {
    return tx(this.ctx.db, () => {
      const syncedAt = this.ctx.nowIso();
      const state: "open" | "closed" = issue.state === "closed" ? "closed" : "open";
      const labels = (issue.labels ?? [])
        .map((l) => (typeof l === "string" ? l : l.name))
        .filter(Boolean);
      const milestone = issue.milestone?.title ?? null;
      const deadline = issue.milestone?.due_on ? String(issue.milestone.due_on).slice(0, 10) : null;
      if (existing) {
        // GitHub owns title, state, labels and milestone for linked issues; Mementos owns workflow status, priority, effort, blocked and private notes.
        const note = this.notes.get(existing.noteId);
        if (issue.title && issue.title !== existing.title) {
          this.notes.update(note.id, { expectedRevision: note.revision, title: issue.title });
        }
        const nextStatus =
          existing.status === "done" && state === "open"
            ? "review"
            : state === "closed"
              ? "done"
              : existing.status;
        const next: Ticket = {
          ...existing,
          title: issue.title ?? existing.title,
          status: nextStatus,
          labels: labels.length > 0 ? labels : existing.labels,
          milestone,
          deadline,
          github: { repo, number: issue.number, url: issue.html_url, state, syncedAt },
          revision: existing.revision + 1,
          updatedAt: syncedAt,
        };
        this.ctx.db
          .prepare(
            "UPDATE tickets SET title = ?, status = ?, labels = ?, milestone = ?, deadline = ?, github_repo = ?, github_number = ?, github_url = ?, github_state = ?, github_synced_at = ?, revision = ?, updated_at = ? WHERE id = ?",
          )
          .run(
            next.title,
            next.status,
            JSON.stringify(next.labels),
            next.milestone,
            next.deadline,
            repo,
            issue.number,
            issue.html_url,
            state,
            syncedAt,
            next.revision,
            next.updatedAt,
            existing.id,
          );
        this.projects.activity(
          projectId,
          existing.id,
          existing.noteId,
          "system",
          "github.synced",
          `Synced from ${repo}#${issue.number}`,
        );
      } else {
        const ticket = this.projects.createTicket(
          {
            projectId,
            title: issue.title ?? `Issue ${issue.number}`,
            kind: "issue",
            status: state === "closed" ? "done" : "backlog",
            labels,
            milestone,
            deadline,
          },
          "system",
        );
        this.projects.updateTicketGithub(ticket.id, {
          repo,
          number: issue.number,
          url: issue.html_url,
          state,
          syncedAt,
        });
        this.projects.activity(
          projectId,
          ticket.id,
          ticket.noteId,
          "system",
          "github.imported",
          `Imported from ${repo}#${issue.number}`,
        );
      }
    });
  }

  async syncGithub(
    input: GithubSyncInput,
  ): Promise<{ imported: number; updated: number; skipped: number; errors: string[] }> {
    const errors: string[] = [];
    const projectRow = this.ctx.db
      .prepare("SELECT id FROM projects WHERE github_repo = ? LIMIT 1")
      .get(input.repo) as Row | undefined;
    if (!projectRow) {
      return {
        imported: 0,
        updated: 0,
        skipped: 0,
        errors: [`No project is linked to ${input.repo}`],
      };
    }
    try {
      const result = await this.importIssues(
        { repo: input.repo, dryRun: input.dryRun ?? false, state: "all" },
        projectRow.id as string,
      );
      return {
        imported: result.imported,
        updated: result.updated,
        skipped: result.skipped,
        errors,
      };
    } catch (error) {
      const message =
        error instanceof DomainError
          ? error.message
          : error instanceof Error
            ? error.message
            : String(error);
      errors.push(message);
      if (error instanceof DomainError && error.code === "unauthorized") {
        this.recordConnection("github", { repo: input.repo }, "needs_reauth", message);
      } else {
        this.recordConnection("github", { repo: input.repo }, "error", message);
      }
      return { imported: 0, updated: 0, skipped: 0, errors };
    }
  }

  /* ----------------------------------------------------- publication */

  previewPublish(ticketId: string, input?: { title?: string; body?: string }): PublishPreview {
    const ticket = this.projects.getTicket(ticketId);
    const title = input?.title ?? ticket.title;
    const body = input?.body ?? "";
    const warnings = scanPublicationContent(`${title}\n${body}`);
    const duplicates = this.findDuplicateCandidates(ticket.projectId, title);
    const duplicateWarnings =
      duplicates.length > 0
        ? [`Possible duplicates: ${duplicates.map((d) => d.ticketId).join(", ")}`]
        : [];
    const allWarnings = [...warnings, ...duplicateWarnings];
    return {
      ticketId,
      title,
      body,
      duplicateCandidates: duplicates,
      warnings: allWarnings,
      privateContentExcluded: true,
      ok: warnings.length === 0,
    };
  }

  private findDuplicateCandidates(
    projectId: string,
    title: string,
  ): { ticketId: string; title: string; score: number }[] {
    const tokens = title
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length > 2);
    if (tokens.length === 0) return [];
    const rows = this.ctx.db
      .prepare("SELECT id, title FROM tickets WHERE project_id = ?")
      .all(projectId) as { id: string; title: string }[];
    const scored: { ticketId: string; title: string; score: number }[] = [];
    for (const row of rows) {
      const lower = row.title.toLowerCase();
      const matched = tokens.filter((t) => lower.includes(t)).length;
      if (matched > 0)
        scored.push({ ticketId: row.id, title: row.title, score: matched / tokens.length });
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .filter((s) => s.score >= 0.5);
  }

  async publish(ticketId: string, input: PublishInput): Promise<PublishResult> {
    const ticket = this.projects.getTicket(ticketId);
    if (ticket.revision !== input.expectedRevision) {
      throw new DomainError(
        "revision_conflict",
        `Ticket ${ticketId} was modified by another writer`,
        {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${ticket.revision}`,
            ],
          },
          current: ticket,
        },
      );
    }
    const title = input.title ?? ticket.title;
    if (input.body === undefined) {
      throw new DomainError(
        "publication_blocked",
        "Select the public content explicitly before publishing",
        {
          fields: {
            body: [
              "Provide the public issue body; private note content is never published automatically",
            ],
          },
        },
      );
    }
    const body = input.body;
    const preview = this.previewPublish(ticketId, { title, body });
    const blocking = preview.warnings.filter(
      (w) => w.startsWith("Possible secret") || w.startsWith("Private path"),
    );
    if (blocking.length > 0) {
      throw new DomainError("publication_blocked", `Publication blocked: ${blocking.join("; ")}`, {
        fields: { body: blocking },
      });
    }
    if (input.dryRun) {
      return { dryRun: true, ticket, github: ticket.github, payload: { title, body } };
    }
    if (!input.confirm) {
      throw new DomainError(
        "confirm_required",
        "Publishing to GitHub requires explicit confirmation",
        {
          fields: { confirm: ["Set confirm=true after reviewing the preview"] },
        },
      );
    }
    const project = this.projects.getProject(ticket.projectId);
    const repo = input.repo ?? project.githubRepo;
    if (!repo)
      throw validation("No GitHub repository is linked to this project", {
        repo: ["Pass repo or link the project"],
      });
    if (input.idempotencyKey) {
      const existing = this.ctx.db
        .prepare("SELECT entity_id FROM idempotency_keys WHERE key = ? AND scope = 'publish'")
        .get(input.idempotencyKey) as { entity_id: string } | undefined;
      if (existing) {
        const done = this.projects.getTicket(existing.entity_id);
        return { dryRun: false, ticket: done, github: done.github, payload: { title, body } };
      }
    }
    let result: HttpResult;
    if (ticket.github && ticket.github.repo === repo) {
      result = await requestJson(
        this.ctx,
        `${this.ctx.config.githubBaseUrl}/repos/${repo}/issues/${ticket.github.number}`,
        {
          method: "PATCH",
          headers: githubHeaders(this.ctx),
          body: JSON.stringify({ title, body }),
        },
      );
    } else {
      result = await requestJson(
        this.ctx,
        `${this.ctx.config.githubBaseUrl}/repos/${repo}/issues`,
        {
          method: "POST",
          headers: githubHeaders(this.ctx),
          body: JSON.stringify({ title, body }),
        },
      );
    }
    if (result.status === 401)
      throw new DomainError("unauthorized", "GitHub token is missing or expired");
    if (result.status >= 400)
      throw new DomainError(
        "unavailable",
        `GitHub returned ${result.status}: ${JSON.stringify(result.body).slice(0, 200)}`,
      );
    const created = result.body as { number: number; html_url: string; state?: string };
    const syncedAt = this.ctx.nowIso();
    this.projects.updateTicketGithub(ticket.id, {
      repo,
      number: created.number,
      url: created.html_url,
      state: created.state === "closed" ? "closed" : "open",
      syncedAt,
    });
    this.projects.markPublished(ticket.id);
    this.projects.activity(
      ticket.projectId,
      ticket.id,
      ticket.noteId,
      "user",
      "ticket.published",
      `Published to ${repo}#${created.number}`,
    );
    if (input.idempotencyKey) {
      this.ctx.db
        .prepare(
          "INSERT OR IGNORE INTO idempotency_keys (key, scope, entity_id, created_at) VALUES (?, 'publish', ?, ?)",
        )
        .run(input.idempotencyKey, ticket.id, syncedAt);
    }
    const updated = this.projects.getTicket(ticket.id);
    return { dryRun: false, ticket: updated, github: updated.github, payload: { title, body } };
  }

  /* ------------------------------------------- github projects v2 (graphql) */

  /**
   * GH-05: GitHub Projects V2 sync through GraphQL. GitHub owns synchronized fields
   * (Status, Priority) for items linked to a project V2; Mementos keeps private notes.
   */
  async syncGithubProjectsV2(input: {
    projectId: string;
    owner: string;
    projectNumber: number;
    dryRun?: boolean;
  }): Promise<{ updated: number; skipped: number; items: number; errors: string[] }> {
    this.projects.getProject(input.projectId);
    const query = `query($owner: String!, $number: Int!) {
      organization(login: $owner) {
        projectV2(number: $number) {
          items(first: 100) {
            nodes {
              id
              fieldValues(first: 20) {
                nodes {
                  ... on ProjectV2ItemFieldSingleSelectValue {
                    name
                    field { ... on ProjectV2SingleSelectField { name } }
                  }
                }
              }
              content {
                ... on Issue { number title state url repository { nameWithOwner } }
              }
            }
          }
        }
      }
    }`;
    const result = await requestJson(this.ctx, `${this.ctx.config.githubBaseUrl}/graphql`, {
      method: "POST",
      headers: githubHeaders(this.ctx),
      body: JSON.stringify({
        query,
        variables: { owner: input.owner, number: input.projectNumber },
      }),
    });
    if (result.status === 401) {
      this.recordConnection(
        "github",
        { owner: input.owner },
        "needs_reauth",
        "GitHub token expired",
      );
      throw new DomainError("unauthorized", "GitHub token is missing or expired");
    }
    if (result.status >= 400)
      throw new DomainError("unavailable", `GitHub GraphQL returned ${result.status}`);
    const body = result.body as {
      errors?: { message: string }[];
      data?: { organization?: { projectV2?: { items?: { nodes?: unknown[] } } } };
    };
    const errors = (body.errors ?? []).map((e) => e.message);
    const nodes = (body.data?.organization?.projectV2?.items?.nodes ?? []) as ProjectsV2Node[];
    let updated = 0;
    let skipped = 0;
    for (const node of nodes) {
      const issue = node.content;
      if (!issue || !issue.repository?.nameWithOwner || !issue.number) {
        skipped += 1;
        continue;
      }
      const ticket = this.findTicketByGithub(issue.repository.nameWithOwner, issue.number);
      if (!ticket) {
        skipped += 1;
        continue;
      }
      const fields = new Map<string, string>();
      for (const value of node.fieldValues?.nodes ?? []) {
        if (value && value.field?.name && value.name)
          fields.set(value.field.name.toLowerCase(), value.name);
      }
      const mappedStatus = mapProjectsV2Status(fields.get("status"));
      const mappedPriority = mapProjectsV2Priority(fields.get("priority"));
      if (!mappedStatus && !mappedPriority) {
        skipped += 1;
        continue;
      }
      if (input.dryRun) {
        updated += 1;
        continue;
      }
      const project = this.projects.getProject(ticket.projectId);
      const statusAllowed =
        mappedStatus && project.statuses.some((s) => s.key === mappedStatus)
          ? mappedStatus
          : undefined;
      const changedStatus = statusAllowed && statusAllowed !== ticket.status;
      const changedPriority = mappedPriority && mappedPriority !== ticket.priority;
      if (!changedStatus && !changedPriority) {
        skipped += 1;
        continue;
      }
      this.projects.updateTicket(
        ticket.id,
        {
          expectedRevision: ticket.revision,
          ...(statusAllowed ? { status: statusAllowed } : {}),
          ...(mappedPriority ? { priority: mappedPriority } : {}),
        },
        "system",
      );
      updated += 1;
    }
    return { updated, skipped, items: nodes.length, errors };
  }

  /* ---------------------------------------------------- google calendar */

  /** CAL-03: PKCE + loopback OAuth URL for desktop/CLI flows (no public inbound). */
  googleOAuthUrl(input: { redirectUri: string; clientId?: string }): {
    url: string;
    codeVerifier: string;
    state: string;
  } {
    const clientId = input.clientId ?? this.ctx.config.googleClientId;
    if (!clientId)
      throw validation("Google OAuth client id is not configured", {
        clientId: ["Set GOOGLE_CLIENT_ID or pass clientId"],
      });
    const { verifier, challenge } = createPkcePair();
    const state = randomBytes(16).toString("base64url");
    const url = createGoogleAuthUrl(
      { clientId, redirectUri: input.redirectUri, authBaseUrl: this.ctx.config.googleAuthBaseUrl },
      challenge,
      state,
    );
    return { url, codeVerifier: verifier, state };
  }

  async googleOAuthExchange(input: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
    calendarId: string;
    clientId?: string;
    clientSecret?: string;
  }): Promise<{
    connection: ReturnType<IntegrationsService["googleCalendarConnection"]>;
    tokens: { hasAccessToken: true; hasRefreshToken: boolean };
  }> {
    const clientId = input.clientId ?? this.ctx.config.googleClientId;
    if (!clientId)
      throw validation("Google OAuth client id is not configured", {
        clientId: ["Set GOOGLE_CLIENT_ID or pass clientId"],
      });
    const tokens = await exchangeGoogleCode(
      {
        clientId,
        clientSecret: input.clientSecret ?? this.ctx.config.googleClientSecret,
        redirectUri: input.redirectUri,
        tokenBaseUrl: this.ctx.config.googleTokenBaseUrl,
      },
      { code: input.code, codeVerifier: input.codeVerifier },
      this.ctx.fetchImpl,
    );
    this.recordConnection(
      "google_calendar",
      {
        calendarId: input.calendarId,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      "idle",
      null,
    );
    return {
      connection: this.googleCalendarConnection(),
      tokens: { hasAccessToken: true, hasRefreshToken: Boolean(tokens.refreshToken) },
    };
  }

  private recordConnection(
    provider: string,
    config: Record<string, unknown>,
    status: string,
    error: string | null,
    syncToken?: string | null,
    lastSyncAt?: string | null,
  ): void {
    const now = this.ctx.nowIso();
    const existing = this.ctx.db
      .prepare("SELECT * FROM integration_connections WHERE provider = ?")
      .get(provider) as Row | undefined;
    if (existing) {
      this.ctx.db
        .prepare(
          "UPDATE integration_connections SET config = ?, status = ?, last_error = ?, sync_token = COALESCE(?, sync_token), last_sync_at = COALESCE(?, last_sync_at), updated_at = ? WHERE provider = ?",
        )
        .run(
          JSON.stringify(config),
          status,
          error,
          syncToken ?? null,
          lastSyncAt ?? null,
          now,
          provider,
        );
    } else {
      this.ctx.db
        .prepare(
          "INSERT INTO integration_connections (provider, config, status, last_error, sync_token, last_sync_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          provider,
          JSON.stringify(config),
          status,
          error,
          syncToken ?? null,
          lastSyncAt ?? null,
          now,
        );
    }
  }

  connectGoogleCalendar(input: {
    calendarId: string;
    accessToken: string;
    refreshToken?: string;
  }): {
    connected: boolean;
    calendarId: string | null;
    syncToken: string | null;
    lastSyncAt: string | null;
    lastError: string | null;
    status: string;
  } {
    this.recordConnection(
      "google_calendar",
      {
        calendarId: input.calendarId,
        accessToken: input.accessToken,
        refreshToken: input.refreshToken ?? null,
      },
      "idle",
      null,
    );
    return this.googleCalendarConnection();
  }

  googleCalendarConnection(): {
    connected: boolean;
    calendarId: string | null;
    syncToken: string | null;
    lastSyncAt: string | null;
    lastError: string | null;
    status: "idle" | "syncing" | "error" | "needs_reauth";
  } {
    const row = this.ctx.db
      .prepare("SELECT * FROM integration_connections WHERE provider = 'google_calendar'")
      .get() as Row | undefined;
    if (!row)
      return {
        connected: false,
        calendarId: null,
        syncToken: null,
        lastSyncAt: null,
        lastError: null,
        status: "idle",
      };
    const config = JSON.parse(row.config as string) as {
      calendarId?: string;
      accessToken?: string;
    };
    return {
      connected: Boolean(config.accessToken),
      calendarId: config.calendarId ?? null,
      syncToken: (row.sync_token as string | null) ?? null,
      lastSyncAt: (row.last_sync_at as string | null) ?? null,
      lastError: (row.last_error as string | null) ?? null,
      status: row.status as "idle" | "syncing" | "error" | "needs_reauth",
    };
  }

  async syncGoogleCalendar(
    input: { dryRun?: boolean } = {},
  ): Promise<{
    imported: number;
    updated: number;
    removed: number;
    status: ReturnType<IntegrationsService["googleCalendarConnection"]>;
    errors: string[];
  }> {
    const row = this.ctx.db
      .prepare("SELECT * FROM integration_connections WHERE provider = 'google_calendar'")
      .get() as Row | undefined;
    if (!row) throw new DomainError("not_found", "Google Calendar is not connected");
    const config = JSON.parse(row.config as string) as {
      calendarId?: string;
      accessToken?: string;
    };
    if (!config.accessToken || !config.calendarId)
      throw new DomainError("unauthorized", "Google Calendar credentials are incomplete");
    let syncToken = (row.sync_token as string | null) ?? null;
    let imported = 0;
    let updated = 0;
    let removed = 0;
    const errors: string[] = [];

    const runFetch = async (token: string | null) => {
      const params = new URLSearchParams({ maxResults: "250", singleEvents: "true" });
      if (token) params.set("syncToken", token);
      const url = `${this.ctx.config.googleCalendarBaseUrl}/calendars/${encodeURIComponent(config.calendarId!)}/events?${params.toString()}`;
      return requestJson(this.ctx, url, {
        headers: { authorization: `Bearer ${config.accessToken}`, accept: "application/json" },
      });
    };

    let response = await runFetch(syncToken);
    if (response.status === 410) {
      // Expired sync token: clear it and perform a full resync.
      syncToken = null;
      this.recordConnection(
        "google_calendar",
        config,
        "syncing",
        "Sync token expired; full resync",
        null,
      );
      response = await runFetch(null);
    }
    if (response.status === 401) {
      this.recordConnection(
        "google_calendar",
        config,
        "needs_reauth",
        "Google authorization expired; reconnect required",
      );
      return {
        imported,
        updated,
        removed,
        status: this.googleCalendarConnection(),
        errors: ["Authorization expired"],
      };
    }
    if (response.status >= 400) {
      const message = `Google Calendar returned ${response.status}`;
      this.recordConnection("google_calendar", config, "error", message);
      return {
        imported,
        updated,
        removed,
        status: this.googleCalendarConnection(),
        errors: [message],
      };
    }
    const body = response.body as { items?: GoogleEvent[]; nextSyncToken?: string };
    for (const item of body.items ?? []) {
      if (!item.id) continue;
      if (item.status === "cancelled") {
        if (!input.dryRun) {
          const existing = this.ctx.db
            .prepare("SELECT id FROM events WHERE source = 'google' AND external_id = ?")
            .get(item.id) as Row | undefined;
          if (existing) {
            this.ctx.db.prepare("DELETE FROM events WHERE id = ?").run(existing.id as string);
            removed += 1;
          }
        } else removed += 1;
        continue;
      }
      const start =
        item.start?.dateTime ?? (item.start?.date ? `${item.start.date}T00:00:00.000Z` : null);
      const end = item.end?.dateTime ?? (item.end?.date ? `${item.end.date}T00:00:00.000Z` : null);
      if (!start) continue;
      if (input.dryRun) {
        const existing = this.ctx.db
          .prepare("SELECT id FROM events WHERE source = 'google' AND external_id = ?")
          .get(item.id);
        if (existing) updated += 1;
        else imported += 1;
        continue;
      }
      const outcome = this.planning.upsertExternalEvent("google", item.id, {
        title: item.summary ?? "(untitled event)",
        description: item.description ?? "",
        start,
        end,
        location: item.location ?? null,
        sourceUpdatedAt: item.updated ?? this.ctx.nowIso(),
      });
      if (outcome === "imported") imported += 1;
      else if (outcome === "updated") updated += 1;
    }
    const nextToken = body.nextSyncToken ?? syncToken;
    if (!input.dryRun) {
      this.recordConnection("google_calendar", config, "idle", null, nextToken, this.ctx.nowIso());
    }
    return { imported, updated, removed, status: this.googleCalendarConnection(), errors };
  }

  /**
   * CAL-01 outbound push: Mementos owns local events (source stays 'local');
   * Google receives a copy linked via google_event_id. Google owns fields only
   * for source='google' imported events (handled by syncGoogleCalendar).
   */
  async pushEventToGoogle(
    eventIdOrInput: string | { eventId: string; expectedRevision: number; dryRun?: boolean },
    maybeInput?: { expectedRevision: number; dryRun?: boolean },
  ): Promise<{
    event: ReturnType<PlanningService["getEvent"]>;
    googleEventId: string | null;
    dryRun: boolean;
  }> {
    const eventId = typeof eventIdOrInput === "string" ? eventIdOrInput : eventIdOrInput.eventId;
    const input =
      typeof eventIdOrInput === "string" ? (maybeInput ?? { expectedRevision: 0 }) : eventIdOrInput;
    const event = this.planning.getEvent(eventId);
    if (event.revision !== input.expectedRevision) {
      throw new DomainError(
        "revision_conflict",
        `Event ${eventId} was modified by another writer`,
        {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${event.revision}`,
            ],
          },
          current: event,
        },
      );
    }
    const dryRun = Boolean(input.dryRun);
    const linkedId = event.googleEventId ?? (event.source === "google" ? event.externalId : null);
    if (dryRun) return { event, googleEventId: linkedId, dryRun: true };
    const row = this.ctx.db
      .prepare("SELECT * FROM integration_connections WHERE provider = 'google_calendar'")
      .get() as Row | undefined;
    const config = row
      ? (JSON.parse(row.config as string) as { calendarId?: string; accessToken?: string })
      : null;
    if (!row || !config?.accessToken || !config.calendarId) {
      throw new DomainError("not_found", "Google Calendar is not connected");
    }
    const toGoogleTime = (value: string, allDay: boolean) =>
      allDay ? { date: value.slice(0, 10) } : { dateTime: value };
    const body: Record<string, unknown> = {
      summary: event.title,
      description: event.description,
      start: toGoogleTime(event.start, event.allDay),
    };
    if (event.location) body.location = event.location;
    if (event.end) body.end = toGoogleTime(event.end, event.allDay);
    const base = `${this.ctx.config.googleCalendarBaseUrl}/calendars/${encodeURIComponent(config.calendarId)}/events`;
    const url = linkedId ? `${base}/${encodeURIComponent(linkedId)}` : base;
    const response = await this.ctx.fetchImpl(url, {
      method: linkedId ? "PATCH" : "POST",
      headers: {
        authorization: `Bearer ${config.accessToken}`,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    let parsed: { id?: string } = {};
    try {
      parsed = text ? (JSON.parse(text) as { id?: string }) : {};
    } catch {
      parsed = {};
    }
    if (response.status === 401)
      throw new DomainError(
        "unauthorized",
        "Google Calendar authorization expired; reconnect required",
      );
    if (response.status >= 400)
      throw new DomainError(
        "unavailable",
        `Google Calendar returned ${response.status}: ${text.slice(0, 200)}`,
      );
    const googleEventId = parsed.id ?? linkedId;
    const syncedAt = this.ctx.nowIso();
    this.ctx.db
      .prepare(
        "UPDATE events SET google_event_id = ?, google_synced_at = ?, updated_at = ? WHERE id = ?",
      )
      .run(googleEventId, syncedAt, syncedAt, eventId);
    return { event: this.planning.getEvent(eventId), googleEventId, dryRun: false };
  }

  /** Outbound polling tick: enqueue deduped sync jobs for connected integrations. */
  syncTick(): { enqueued: number } {
    let enqueued = 0;
    const hasPending = (kind: string, match?: (payload: Record<string, unknown>) => boolean) => {
      const rows = this.ctx.db
        .prepare("SELECT payload FROM jobs WHERE kind = ? AND status IN ('pending', 'running')")
        .all(kind) as Row[];
      return rows.some((r) => {
        if (!match) return true;
        try {
          return match(JSON.parse(r.payload as string) as Record<string, unknown>);
        } catch {
          return false;
        }
      });
    };
    const connection = this.googleCalendarConnection();
    if (
      connection.connected &&
      connection.status !== "needs_reauth" &&
      !hasPending("google_calendar.sync")
    ) {
      this.enqueueJob("google_calendar.sync", {});
      enqueued += 1;
    }
    const repos = this.ctx.db
      .prepare(
        "SELECT DISTINCT github_repo FROM projects WHERE github_repo IS NOT NULL AND github_repo <> ''",
      )
      .all() as Row[];
    for (const r of repos) {
      const repo = r.github_repo as string;
      if (!hasPending("github.sync", (p) => p.repo === repo)) {
        this.enqueueJob("github.sync", { repo });
        enqueued += 1;
      }
    }
    return { enqueued };
  }

  /* -------------------------------------------------------------- jobs */

  enqueueJob(kind: string, payload: Record<string, unknown>, runAfterMs = 0): string {
    const id = this.ctx.id();
    const now = this.ctx.now();
    this.ctx.db
      .prepare(
        "INSERT INTO jobs (id, kind, payload, status, attempts, run_after, created_at, updated_at) VALUES (?, ?, ?, 'pending', 0, ?, ?, ?)",
      )
      .run(
        id,
        kind,
        JSON.stringify(payload),
        new Date(now.getTime() + runAfterMs).toISOString(),
        now.toISOString(),
        now.toISOString(),
      );
    return id;
  }

  listJobs(
    limit = 50,
  ): {
    id: string;
    kind: string;
    status: string;
    attempts: number;
    runAfter: string;
    lastError: string | null;
  }[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?")
      .all(limit) as Row[];
    return rows.map((r) => ({
      id: r.id as string,
      kind: r.kind as string,
      status: r.status as string,
      attempts: r.attempts as number,
      runAfter: r.run_after as string,
      lastError: (r.last_error as string | null) ?? null,
    }));
  }

  async runPendingJobs(): Promise<{ processed: number; failed: number }> {
    const now = this.ctx.nowIso();
    const rows = this.ctx.db
      .prepare(
        "SELECT * FROM jobs WHERE status = 'pending' AND run_after <= ? ORDER BY run_after ASC LIMIT 20",
      )
      .all(now) as Row[];
    let processed = 0;
    let failed = 0;
    for (const row of rows) {
      const id = row.id as string;
      const kind = row.kind as string;
      const payload = JSON.parse(row.payload as string) as Record<string, unknown>;
      const attempts = row.attempts as number;
      try {
        if (kind === "github.sync") {
          const result = await this.syncGithub({ repo: String(payload.repo ?? "") });
          if (result.errors.length > 0) throw new Error(result.errors.join("; "));
        } else if (kind === "google_calendar.sync") {
          const result = await this.syncGoogleCalendar({});
          if (result.errors.length > 0) throw new Error(result.errors.join("; "));
        }
        this.ctx.db
          .prepare("UPDATE jobs SET status = 'done', attempts = ?, updated_at = ? WHERE id = ?")
          .run(attempts + 1, this.ctx.nowIso(), id);
        processed += 1;
      } catch (error) {
        failed += 1;
        const nextAttempts = attempts + 1;
        const message = error instanceof Error ? error.message : String(error);
        if (nextAttempts >= 5) {
          this.ctx.db
            .prepare(
              "UPDATE jobs SET status = 'failed', attempts = ?, last_error = ?, updated_at = ? WHERE id = ?",
            )
            .run(nextAttempts, message, this.ctx.nowIso(), id);
        } else {
          const backoffMs =
            this.retryDelayMs > 0
              ? this.retryDelayMs * 2 ** nextAttempts
              : 60_000 * 2 ** (nextAttempts - 1);
          const runAfter = new Date(this.ctx.now().getTime() + backoffMs).toISOString();
          this.ctx.db
            .prepare(
              "UPDATE jobs SET attempts = ?, last_error = ?, run_after = ?, updated_at = ? WHERE id = ?",
            )
            .run(nextAttempts, message, runAfter, this.ctx.nowIso(), id);
        }
      }
    }
    return { processed, failed };
  }
}

interface GithubIssue {
  number: number;
  title: string;
  state: string;
  html_url: string;
  labels?: ({ name: string } | string)[];
  milestone?: { title?: string; due_on?: string | null } | null;
  pull_request?: unknown;
}

interface GoogleEvent {
  id?: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  updated?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

interface ProjectsV2Node {
  id?: string;
  fieldValues?: { nodes?: ({ name?: string; field?: { name?: string } } | null)[] };
  content?: {
    number?: number;
    title?: string;
    state?: string;
    url?: string;
    repository?: { nameWithOwner?: string };
  } | null;
}

function mapProjectsV2Status(
  name: string | undefined,
): "backlog" | "ready" | "in_progress" | "review" | "done" | undefined {
  if (!name) return undefined;
  const key = name
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (["backlog", "ready", "in_progress", "review", "done"].includes(key))
    return key as "backlog" | "ready" | "in_progress" | "review" | "done";
  return undefined;
}

function mapProjectsV2Priority(name: string | undefined): "S" | "M" | "L" | undefined {
  if (!name) return undefined;
  const v = name.trim().toUpperCase();
  return v === "S" || v === "M" || v === "L" ? v : undefined;
}
