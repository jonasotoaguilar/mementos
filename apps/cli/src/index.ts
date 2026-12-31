#!/usr/bin/env node
import { Command } from "commander";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { ApiError, createMementosClient } from "@mementos/client";

interface ProfileStore {
  default?: string;
  profiles: Record<string, { url: string; token?: string }>;
}

function configPath(): string {
  const dir = process.env.MEMENTOS_CONFIG_DIR ?? join(homedir(), ".config", "mementos");
  return join(dir, "profiles.json");
}

function loadProfiles(): ProfileStore {
  const path = configPath();
  if (!existsSync(path)) return { profiles: {} };
  try {
    return JSON.parse(readFileSync(path, "utf8")) as ProfileStore;
  } catch {
    return { profiles: {} };
  }
}

function saveProfiles(store: ProfileStore): void {
  const path = configPath();
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, JSON.stringify(store, null, 2), { mode: 0o600 });
}

function readStdin(): string {
  return readFileSync(0, "utf8");
}

function exitFor(error: unknown): never {
  if (error instanceof ApiError) {
    console.error(
      JSON.stringify({
        error: {
          code: error.code,
          message: error.message,
          fields: error.fields,
          requestId: error.requestId,
        },
      }),
    );
    if (error.status === 404) process.exit(3);
    if (error.status === 409 || error.status === 428) process.exit(4);
    if (error.status === 401 || error.status === 403) process.exit(5);
    if (error.status === 400 || error.status === 422) process.exit(2);
    process.exit(1);
  }
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

const program = new Command();
program
  .name("mementos")
  .description("Mementos CLI — private Markdown-first workspace")
  .version("0.1.0");
program.option("--json", "machine readable JSON output");
program.option("--profile <name>", "profile from ~/.config/mementos/profiles.json");
program.option("--url <url>", "server URL");
program.option("--token <token>", "agent token");

function client() {
  const opts = program.opts<{ profile?: string; url?: string; token?: string }>();
  const store = loadProfiles();
  const profileName = opts.profile ?? store.default;
  const profile = profileName ? store.profiles[profileName] : undefined;
  const env = process.env;
  return createMementosClient({
    baseUrl: opts.url ?? env.MEMENTOS_URL ?? profile?.url ?? "http://127.0.0.1:8787",
    token: opts.token ?? env.MEMENTOS_TOKEN ?? profile?.token,
  });
}

function output(data: unknown, human?: string): void {
  if (program.opts<{ json?: boolean }>().json || human === undefined) {
    process.stdout.write(JSON.stringify(data, null, 2) + "\n");
    return;
  }
  process.stdout.write(human + "\n");
}

program
  .command("capture [text...]")
  .description("Capture a titleless note into Inbox")
  .option("--project <id>", "project id")
  .option("--tag <tag...>", "tags")
  .option("--stdin", "read markdown from stdin")
  .option(
    "--batch <jsonl-file>",
    'capture each line of a JSONL file ({"markdown":...,"tags"?:[]}) or plain text line',
  )
  .action(
    async (
      text: string[],
      opts: { project?: string; tag?: string[]; stdin?: boolean; batch?: string },
    ) => {
      try {
        if (opts.batch) {
          const api = client();
          const lines = readFileSync(opts.batch, "utf8")
            .split(/\r?\n/)
            .filter((line) => line.trim().length > 0);
          const results: unknown[] = [];
          const humanLines: string[] = [];
          let failed = false;
          for (const line of lines) {
            let markdown = line;
            let tags: string[] = opts.tag ?? [];
            try {
              const parsed = JSON.parse(line) as unknown;
              if (
                parsed &&
                typeof parsed === "object" &&
                !Array.isArray(parsed) &&
                typeof (parsed as { markdown?: unknown }).markdown === "string"
              ) {
                markdown = (parsed as { markdown: string }).markdown;
                if (Array.isArray((parsed as { tags?: unknown }).tags))
                  tags = (parsed as { tags: string[] }).tags;
              }
            } catch {
              /* plain text line */
            }
            try {
              const note = await api.notes.capture({
                markdown,
                projectId: opts.project ?? null,
                tags,
                idempotencyKey: `batch-${randomUUID()}`,
              });
              results.push(note);
              humanLines.push(`Captured ${note.id} (revision ${note.revision})`);
            } catch (error) {
              failed = true;
              const err =
                error instanceof ApiError
                  ? { code: error.code, message: error.message }
                  : {
                      code: "internal_error",
                      message: error instanceof Error ? error.message : String(error),
                    };
              results.push({ error: err });
              humanLines.push(`Failed: ${err.message}`);
            }
          }
          output(results, humanLines.join("\n"));
          if (failed) process.exit(1);
          return;
        }
        const markdown = opts.stdin ? readStdin() : text.join(" ");
        const note = await client().notes.capture({
          markdown,
          projectId: opts.project ?? null,
          tags: opts.tag ?? [],
        });
        output(note, `Captured ${note.id} (revision ${note.revision})`);
      } catch (error) {
        exitFor(error);
      }
    },
  );

program
  .command("search <query>")
  .description("Search notes")
  .option("--project <id>")
  .option("--tag <tag>")
  .option("--state <state>")
  .option("--limit <n>", "page size", (v) => Number(v))
  .option("--cursor <cursor>")
  .action(async (query: string, opts: Record<string, unknown>) => {
    try {
      const result = await client().search.query({ q: query, ...opts });
      output(
        result,
        result.items
          .map((h: { noteId: string; title: string }) => `${h.noteId}  ${h.title}`)
          .join("\n"),
      );
    } catch (error) {
      exitFor(error);
    }
  });

const note = program.command("note").description("Note operations");
note
  .command("create")
  .option("--template <slug>", "template id or slug")
  .option("--project <id>")
  .option("--tag <tag...>")
  .option("--title <title>")
  .option("--file <path>")
  .option("--stdin")
  .action(
    async (opts: {
      template?: string;
      project?: string;
      tag?: string[];
      title?: string;
      file?: string;
      stdin?: boolean;
    }) => {
      try {
        const api = client();
        const markdown = opts.file
          ? readFileSync(opts.file, "utf8")
          : opts.stdin
            ? readStdin()
            : "";
        let created;
        if (opts.template) {
          const templates = await api.templates.list();
          const found = templates.find(
            (t: { id: string; slug: string }) => t.id === opts.template || t.slug === opts.template,
          );
          if (!found) throw new Error(`Template '${opts.template}' not found`);
          created = await api.notes.fromTemplate({
            templateId: found.id,
            title: opts.title,
            projectId: opts.project ?? null,
            tags: opts.tag ?? [],
          });
        } else {
          created = await api.notes.create({
            markdown,
            title: opts.title,
            projectId: opts.project ?? null,
            tags: opts.tag ?? [],
          });
        }
        output(created, `Created ${created.id}`);
      } catch (error) {
        exitFor(error);
      }
    },
  );
note
  .command("read <id>")
  .option("--export", "print exported Markdown")
  .action(async (id: string, opts: { export?: boolean }) => {
    try {
      const api = client();
      if (opts.export) {
        const exp = await api.notes.export(id);
        process.stdout.write(exp.markdown + "\n");
      } else {
        const n = await api.notes.get(id);
        output(n, n.markdown);
      }
    } catch (error) {
      exitFor(error);
    }
  });
note
  .command("edit <id>")
  .option("--title <title>")
  .option("--file <path>")
  .option("--stdin")
  .option("--expected-revision <n>", "expected revision", (v) => Number(v))
  .action(
    async (
      id: string,
      opts: { title?: string; file?: string; stdin?: boolean; expectedRevision?: number },
    ) => {
      try {
        const api = client();
        const current = await api.notes.get(id);
        const markdown = opts.file
          ? readFileSync(opts.file, "utf8")
          : opts.stdin
            ? readStdin()
            : undefined;
        const updated = await api.notes.update(id, {
          expectedRevision: opts.expectedRevision ?? current.revision,
          ...(opts.title !== undefined ? { title: opts.title } : {}),
          ...(markdown !== undefined ? { markdown } : {}),
        });
        output(updated, `Updated ${updated.id} to revision ${updated.revision}`);
      } catch (error) {
        exitFor(error);
      }
    },
  );
note
  .command("list")
  .option("--state <state>")
  .option("--project <id>")
  .option("--tag <tag>")
  .option("--limit <n>", "", (v) => Number(v))
  .option("--cursor <cursor>")
  .action(async (opts: Record<string, unknown>) => {
    try {
      const result = await client().notes.list(opts);
      output(
        result,
        result.items.map((n: { id: string; title: string }) => `${n.id}  ${n.title}`).join("\n"),
      );
    } catch (error) {
      exitFor(error);
    }
  });
for (const action of ["archive", "trash", "restore"] as const) {
  note
    .command(`${action} <ids...>`)
    .description(`${action} one or more notes`)
    .action(async (ids: string[]) => {
      try {
        const api = client();
        const results: unknown[] = [];
        const humanLines: string[] = [];
        for (const id of ids) {
          results.push(await api.notes[action](id));
          humanLines.push(`${action} ok: ${id}`);
        }
        output(results, humanLines.join("\n"));
      } catch (error) {
        exitFor(error);
      }
    });
}
note
  .command("delete <ids...>")
  .description("Delete one or more notes (requires --confirm)")
  .option("--confirm")
  .action(async (ids: string[], opts: { confirm?: boolean }) => {
    try {
      const api = client();
      const results: unknown[] = [];
      const humanLines: string[] = [];
      for (const id of ids) {
        results.push(await api.notes.delete(id, Boolean(opts.confirm)));
        humanLines.push(`Deleted ${id}`);
      }
      output(results, humanLines.join("\n"));
    } catch (error) {
      exitFor(error);
    }
  });
note.command("revisions <id>").action(async (id: string) => {
  try {
    const result = await client().notes.revisions(id);
    output(
      result,
      result.items.map((r: { id: string; revision: number }) => `${r.revision} ${r.id}`).join("\n"),
    );
  } catch (error) {
    exitFor(error);
  }
});
note
  .command("restore-revision <id> <revisionId>")
  .requiredOption("--expected-revision <n>", "", (v) => Number(v))
  .action(async (id: string, revisionId: string, opts: { expectedRevision: number }) => {
    try {
      const result = await client().notes.restoreRevision(id, revisionId, opts.expectedRevision);
      output(result, `Restored revision into revision ${result.revision}`);
    } catch (error) {
      exitFor(error);
    }
  });

const project = program.command("project").description("Projects");
project.command("list").action(async () => {
  try {
    const result = await client().projects.list();
    output(
      result,
      result.items
        .map((p: { id: string; key: string; name: string }) => `${p.id}  ${p.key}  ${p.name}`)
        .join("\n"),
    );
  } catch (error) {
    exitFor(error);
  }
});
project
  .command("create <name>")
  .requiredOption("--key <KEY>")
  .option("--repo <owner/repo>")
  .action(async (name: string, opts: { key: string; repo?: string }) => {
    try {
      const result = await client().projects.create({
        name,
        key: opts.key,
        repo: opts.repo,
        githubRepo: opts.repo ?? null,
      });
      output(result, `Created ${result.key} (${result.id})`);
    } catch (error) {
      exitFor(error);
    }
  });

const issue = program.command("issue").description("Tickets / issues");
issue
  .command("create")
  .requiredOption("--project <id>")
  .requiredOption("--title <title>")
  .option("--kind <kind>")
  .action(async (opts: { project: string; title: string; kind?: string }) => {
    try {
      const result = await client().tickets.create({
        projectId: opts.project,
        title: opts.title,
        kind: opts.kind,
      });
      output(result, `Created ${result.key} (${result.id})`);
    } catch (error) {
      exitFor(error);
    }
  });
issue
  .command("list")
  .option("--project <id>")
  .option("--status <status>")
  .option("--limit <n>", "", (v) => Number(v))
  .action(async (opts: Record<string, unknown>) => {
    try {
      const result = await client().tickets.list(opts);
      output(
        result,
        result.items
          .map(
            (t: { id: string; key: string; title: string; status: string }) =>
              `${t.key}  ${t.status}  ${t.title}  ${t.id}`,
          )
          .join("\n"),
      );
    } catch (error) {
      exitFor(error);
    }
  });
issue
  .command("update <id>")
  .requiredOption("--expected-revision <n>", "", (v) => Number(v))
  .option("--status <status>")
  .option("--blocked")
  .option("--priority <p>")
  .option("--effort <e>")
  .action(
    async (
      id: string,
      opts: {
        expectedRevision: number;
        status?: string;
        blocked?: boolean;
        priority?: string;
        effort?: string;
      },
    ) => {
      try {
        const result = await client().tickets.update(id, {
          expectedRevision: opts.expectedRevision,
          ...(opts.status ? { status: opts.status } : {}),
          ...(opts.blocked !== undefined ? { blocked: opts.blocked } : {}),
          ...(opts.priority ? { priority: opts.priority } : {}),
          ...(opts.effort ? { effort: opts.effort } : {}),
        });
        output(result, `Updated ${result.key} → ${result.status}`);
      } catch (error) {
        exitFor(error);
      }
    },
  );
issue
  .command("publish <id>")
  .requiredOption("--expected-revision <n>", "", (v) => Number(v))
  .option("--body-file <path>")
  .option("--dry-run")
  .option("--confirm")
  .option("--idempotency-key <key>")
  .action(
    async (
      id: string,
      opts: {
        expectedRevision: number;
        bodyFile?: string;
        dryRun?: boolean;
        confirm?: boolean;
        idempotencyKey?: string;
      },
    ) => {
      try {
        const body = opts.bodyFile ? readFileSync(opts.bodyFile, "utf8") : "";
        const payload = {
          expectedRevision: opts.expectedRevision,
          body,
          dryRun: Boolean(opts.dryRun),
          confirm: Boolean(opts.confirm),
          idempotencyKey: opts.idempotencyKey,
        };
        if (opts.dryRun) {
          output({ dryRun: true, payload }, "Dry run: nothing was published");
          return;
        }
        const result = await client().tickets.publish(id, payload);
        output(result, `Published ${result.github?.url ?? ""}`);
      } catch (error) {
        exitFor(error);
      }
    },
  );

const task = program.command("task").description("Tasks");
task
  .command("add <title>")
  .option("--due <date>")
  .option("--time <HH:MM>")
  .option("--project <id>")
  .option("--reminder <iso>")
  .action(
    async (
      title: string,
      opts: { due?: string; time?: string; project?: string; reminder?: string },
    ) => {
      try {
        const result = await client().planning.createTask({
          title,
          dueDate: opts.due,
          dueTime: opts.time,
          projectId: opts.project,
          reminderAt: opts.reminder,
        });
        output(result, `Added task ${result.id}`);
      } catch (error) {
        exitFor(error);
      }
    },
  );
task
  .command("list")
  .option("--done")
  .option("--due <date>")
  .action(async (opts: { done?: boolean; due?: string }) => {
    try {
      const result = await client().planning.tasks({ done: opts.done, dueDate: opts.due });
      output(
        result,
        result.items
          .map(
            (t: { id: string; title: string; done: boolean }) =>
              `${t.done ? "[x]" : "[ ]"} ${t.title}  ${t.id}`,
          )
          .join("\n"),
      );
    } catch (error) {
      exitFor(error);
    }
  });
task
  .command("done <id>")
  .requiredOption("--expected-revision <n>", "", (v) => Number(v))
  .action(async (id: string, opts: { expectedRevision: number }) => {
    try {
      const result = await client().planning.updateTask(id, {
        expectedRevision: opts.expectedRevision,
        done: true,
      });
      output(result, `Done: ${result.title}`);
    } catch (error) {
      exitFor(error);
    }
  });

const study = program.command("study").description("Study");
study
  .command("due")
  .option("--notebook <id>")
  .action(async (opts: { notebook?: string }) => {
    try {
      const result = await client().study.cards({
        dueOnly: true,
        notebookId: opts.notebook,
        state: "active",
      });
      output(
        result,
        result.items.map((c: { id: string; front: string }) => `${c.id}  ${c.front}`).join("\n"),
      );
    } catch (error) {
      exitFor(error);
    }
  });
study
  .command("review <cardId>")
  .requiredOption("--rating <n>", "", (v) => Number(v))
  .option("--idempotency-key <key>")
  .action(async (cardId: string, opts: { rating: number; idempotencyKey?: string }) => {
    try {
      const result = await client().study.review(cardId, {
        rating: opts.rating,
        idempotencyKey: opts.idempotencyKey,
      });
      output(result, `Rated ${opts.rating}: next due ${result.card.fsrs.due}`);
    } catch (error) {
      exitFor(error);
    }
  });
study
  .command("session")
  .option("--mode <mode>")
  .option("--notebook <id>")
  .option("--limit <n>", "", (v) => Number(v))
  .action(async (opts: { mode?: string; notebook?: string; limit?: number }) => {
    try {
      const result = await client().study.createSession({
        mode: opts.mode ?? "review",
        notebookId: opts.notebook,
        limit: opts.limit,
      });
      output(result, `Session ${result.id} with ${result.items.length} cards`);
    } catch (error) {
      exitFor(error);
    }
  });
study
  .command("complete <sessionId>")
  .option("--expected-revision <n>", "", (v) => Number(v))
  .action(async (sessionId: string) => {
    try {
      const result = await client().study.completeSession(sessionId, { answers: [] });
      output(result, `Session completed (+${result.xpAwarded} XP)`);
    } catch (error) {
      exitFor(error);
    }
  });

program
  .command("sync")
  .option("--google-calendar")
  .option("--github")
  .option("--repo <repo>")
  .option("--dry-run")
  .action(
    async (opts: {
      googleCalendar?: boolean;
      github?: boolean;
      repo?: string;
      dryRun?: boolean;
    }) => {
      try {
        const api = client();
        const results: Record<string, unknown> = {};
        if (opts.googleCalendar || (!opts.googleCalendar && !opts.github))
          results.googleCalendar = await api.integrations.googleSync({
            dryRun: Boolean(opts.dryRun),
          });
        if (opts.github)
          results.github = await api.integrations.githubSync({
            repo: opts.repo ?? "",
            dryRun: Boolean(opts.dryRun),
          });
        output(results);
      } catch (error) {
        exitFor(error);
      }
    },
  );

program
  .command("completion <shell>")
  .description("Print shell completion (bash|zsh|fish)")
  .action((shell: string) => {
    const commands = [
      "capture",
      "search",
      "note",
      "project",
      "issue",
      "task",
      "study",
      "sync",
      "completion",
    ];
    const noteSub = [
      "create",
      "read",
      "edit",
      "list",
      "archive",
      "trash",
      "restore",
      "delete",
      "revisions",
      "restore-revision",
    ];
    if (shell === "bash") {
      process.stdout.write(
        `_mementos_completions() { COMPREPLY=($(compgen -W "${commands.join(" ")}" -- "\${COMP_WORDS[1]}")); }\ncomplete -F _mementos_completions mementos\n`,
      );
    } else if (shell === "zsh") {
      process.stdout.write(
        `#compdef mementos\n_mementos() { _values 'commands' ${commands.map((c) => `"${c}"`).join(" ")} }\ncompdef _mementos mementos\n`,
      );
    } else if (shell === "fish") {
      process.stdout.write(
        commands.map((c) => `complete -c mementos -n __fish_use_subcommand -a ${c}`).join("\n") +
          "\n" +
          noteSub
            .map((c) => `complete -c mementos -n '__fish_seen_subcommand_from note' -a ${c}`)
            .join("\n") +
          "\n",
      );
    } else {
      console.error("Shell must be bash, zsh or fish");
      process.exit(2);
    }
  });

program
  .command("profile <action>")
  .option("--name <name>")
  .action((action: string, opts: { name?: string }) => {
    const store = loadProfiles();
    const name = opts.name ?? "default";
    const globalOpts = program.opts<{ url?: string; token?: string }>();
    const url = globalOpts.url ?? process.env.MEMENTOS_URL;
    const tokenValue = globalOpts.token ?? process.env.MEMENTOS_TOKEN;
    if (action === "set") {
      if (!url) {
        console.error("--url is required");
        process.exit(2);
      }
      store.profiles[name] = { url, ...(tokenValue ? { token: tokenValue } : {}) };
      if (!store.default) store.default = name;
      saveProfiles(store);
      output({ ok: true, profile: name });
    } else if (action === "list") {
      output(Object.keys(store.profiles).map((n) => ({ name: n, url: store.profiles[n]!.url })));
    } else if (action === "use") {
      if (!store.profiles[name]) {
        console.error("Unknown profile");
        process.exit(3);
      }
      store.default = name;
      saveProfiles(store);
      output({ ok: true, default: name });
    } else {
      console.error("profile actions: set|list|use");
      process.exit(2);
    }
  });

program.parseAsync(process.argv).catch(exitFor);
