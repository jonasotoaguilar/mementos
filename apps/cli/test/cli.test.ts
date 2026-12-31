import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildApp } from "@mementos/server/app";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");

interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

let baseUrl = "";
let token = "";
let close: () => Promise<void>;
let configDir = "";

async function cli(
  args: string[],
  options: { stdin?: string; env?: Record<string, string> } = {},
): Promise<CliResult> {
  return new Promise((resolvePromise) => {
    const child = spawn("pnpm", ["exec", "tsx", "apps/cli/src/index.ts", ...args], {
      cwd: repoRoot,
      env: {
        ...process.env,
        MEMENTOS_URL: baseUrl,
        MEMENTOS_TOKEN: token,
        MEMENTOS_CONFIG_DIR: configDir,
        ...options.env,
      },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += String(chunk);
    });
    child.stderr.on("data", (chunk) => {
      stderr += String(chunk);
    });
    child.on("close", (code) => resolvePromise({ code: code ?? 1, stdout, stderr }));
    if (options.stdin !== undefined) child.stdin.end(options.stdin);
    else child.stdin.end();
  });
}

beforeAll(async () => {
  configDir = mkdtempSync(join(tmpdir(), "mementos-cli-cfg-"));
  const built = await buildApp({
    dbPath: ":memory:",
    uploadsDir: mkdtempSync(join(tmpdir(), "mementos-cli-up-")),
    logger: false,
  });
  built.domain.auth.bootstrapUser({ username: "owner", password: "correct horse battery" });
  token = built.domain.auth.createAgentToken({
    name: "cli-test",
    scopes: ["read", "write", "publish"],
  }).token;
  const address = await built.app.listen({ host: "127.0.0.1", port: 0 });
  baseUrl = address;
  close = async () => {
    await built.app.close();
  };
}, 30_000);

afterAll(async () => {
  await close?.();
});

describe("mementos CLI", () => {
  it("prints help and version without authentication", async () => {
    const help = await cli(["--help"], { env: { MEMENTOS_TOKEN: "" } });
    expect(help.code).toBe(0);
    expect(help.stdout).toContain("capture");
    expect(help.stdout).toContain("issue");
    expect(help.stdout).toContain("study");
    const version = await cli(["--version"], { env: { MEMENTOS_TOKEN: "" } });
    expect(version.stdout.trim()).toBe("0.1.0");
  }, 30_000);

  it("captures, searches, reads, edits with revision protection and reports exit codes", async () => {
    const captured = await cli([
      "--json",
      "capture",
      "Explore",
      "incremental",
      "indexing",
      "--tag",
      "search",
    ]);
    expect(captured.code).toBe(0);
    const note = JSON.parse(captured.stdout) as { id: string; revision: number; tags: string[] };
    expect(note.revision).toBe(1);
    expect(note.tags).toContain("search");
    expect(note.id).toMatch(/^[0-9A-Z]{26}$/);

    const found = await cli(["--json", "search", "incremental"]);
    expect(found.code).toBe(0);
    const hits = JSON.parse(found.stdout) as { items: { noteId: string; title: string }[] };
    expect(hits.items.some((hit) => hit.noteId === note.id)).toBe(true);

    const read = await cli(["--json", "note", "read", note.id]);
    expect(JSON.parse(read.stdout).markdown).toContain("Explore incremental indexing");

    const file = join(configDir, "edit.md");
    writeFileSync(file, "# Edited CLI note\n\nUpdated body");
    const edited = await cli([
      "--json",
      "note",
      "edit",
      note.id,
      "--file",
      file,
      "--expected-revision",
      "1",
    ]);
    expect(edited.code).toBe(0);
    expect(JSON.parse(edited.stdout).revision).toBe(2);

    // Stale expected revision → exit 4 with JSON error on stderr, content untouched
    const stale = await cli([
      "--json",
      "note",
      "edit",
      note.id,
      "--file",
      file,
      "--expected-revision",
      "1",
    ]);
    expect(stale.code).toBe(4);
    expect(JSON.parse(stale.stderr).error.code).toBe("revision_conflict");
    const after = JSON.parse((await cli(["--json", "note", "read", note.id])).stdout) as {
      markdown: string;
      revision: number;
    };
    expect(after.revision).toBe(2);
    expect(after.markdown).toContain("Updated body");

    // stdin input
    const piped = await cli(["--json", "note", "create", "--stdin"], {
      stdin: "# From stdin\n\npiped markdown",
    });
    expect(piped.code).toBe(0);
    expect(JSON.parse(piped.stdout).markdown).toContain("piped markdown");

    // Unknown note → exit 3
    const missing = await cli(["--json", "note", "read", "missing-id"]);
    expect(missing.code).toBe(3);
    expect(JSON.parse(missing.stderr).error.code).toBe("not_found");

    // Delete without confirmation → 428 mapped to exit 4
    const noConfirm = await cli(["--json", "note", "delete", note.id]);
    expect(noConfirm.code).toBe(4);
    const deleted = await cli(["--json", "note", "delete", note.id, "--confirm"]);
    expect(deleted.code).toBe(0);
  }, 120_000);

  it("batch capture creates one note per JSONL/plain line; note trash accepts multiple ids", async () => {
    const batchFile = join(configDir, "batch.jsonl");
    writeFileSync(
      batchFile,
      JSON.stringify({ markdown: "# Batch one\n\nfrom json", tags: ["batch"] }) +
        "\nplain line two\n",
    );
    const batch = await cli(["--json", "capture", "--batch", batchFile]);
    expect(batch.code).toBe(0);
    const created = JSON.parse(batch.stdout) as { id: string; markdown: string; tags: string[] }[];
    expect(Array.isArray(created)).toBe(true);
    expect(created).toHaveLength(2);
    expect(created[0]!.markdown).toContain("from json");
    expect(created[0]!.tags).toContain("batch");
    expect(created[1]!.markdown).toContain("plain line two");
    expect(created[0]!.id).not.toBe(created[1]!.id);

    const trashed = await cli(["--json", "note", "trash", created[0]!.id, created[1]!.id]);
    expect(trashed.code).toBe(0);
    const results = JSON.parse(trashed.stdout) as { ok: boolean }[];
    expect(results).toHaveLength(2);
    for (const note of created) {
      const read = JSON.parse((await cli(["--json", "note", "read", note.id])).stdout) as {
        state: string;
      };
      expect(read.state).toBe("trash");
    }
  }, 120_000);

  it("runs project, issue, task, study and completion commands against the real API", async () => {
    const projectResult = await cli(["--json", "project", "create", "CLI Project", "--key", "CLI"]);
    expect(projectResult.code).toBe(0);
    const project = JSON.parse(projectResult.stdout) as { id: string; key: string };
    const listProjects = JSON.parse((await cli(["--json", "project", "list"])).stdout) as {
      items: { key: string }[];
    };
    expect(listProjects.items.some((p) => p.key === "CLI")).toBe(true);

    const ticketResult = await cli([
      "--json",
      "issue",
      "create",
      "--project",
      project.id,
      "--title",
      "CLI ticket",
      "--kind",
      "task",
    ]);
    expect(ticketResult.code).toBe(0);
    const ticket = JSON.parse(ticketResult.stdout) as { id: string; key: string; revision: number };
    expect(ticket.key).toBe("CLI-1");
    const updated = await cli([
      "--json",
      "issue",
      "update",
      ticket.id,
      "--expected-revision",
      "1",
      "--status",
      "done",
      "--effort",
      "L",
    ]);
    expect(updated.code).toBe(0);
    expect(JSON.parse(updated.stdout).status).toBe("done");

    const dry = await cli([
      "--json",
      "issue",
      "publish",
      ticket.id,
      "--expected-revision",
      "2",
      "--body-file",
      join(configDir, "edit.md"),
      "--dry-run",
    ]);
    expect(dry.code).toBe(0);
    expect(JSON.parse(dry.stdout).dryRun).toBe(true);

    const taskResult = await cli(["--json", "task", "add", "CLI task", "--due", "2026-12-31"]);
    expect(taskResult.code).toBe(0);
    const task = JSON.parse(taskResult.stdout) as { id: string };
    const tasks = JSON.parse((await cli(["--json", "task", "list"])).stdout) as {
      items: { id: string }[];
    };
    expect(tasks.items.some((t) => t.id === task.id)).toBe(true);
    const doneTask = await cli(["--json", "task", "done", task.id, "--expected-revision", "1"]);
    expect(JSON.parse(doneTask.stdout).done).toBe(true);

    // Study: create an active card through the API, then use CLI due/review/session
    const cardResponse = await fetch(`${baseUrl}/api/v1/cards`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ front: "CLI card front", back: "CLI card back", state: "active" }),
    });
    const card = (await cardResponse.json()) as { id: string; state: string; revision: number };
    expect(card.state).toBe("draft");
    const approved = await fetch(`${baseUrl}/api/v1/cards/${card.id}`, {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ expectedRevision: 1, state: "active" }),
    });
    expect(((await approved.json()) as { state: string }).state).toBe("active");
    const due = JSON.parse((await cli(["--json", "study", "due"])).stdout) as {
      items: { id: string }[];
    };
    expect(due.items.some((c) => c.id === card.id)).toBe(true);
    const review = await cli(["--json", "study", "review", card.id, "--rating", "3"]);
    expect(review.code).toBe(0);
    expect(JSON.parse(review.stdout).log.rating).toBe(3);
    const session = await cli(["--json", "study", "session", "--mode", "review"]);
    expect(session.code).toBe(0);

    for (const shell of ["bash", "zsh", "fish"]) {
      const completion = await cli(["completion", shell]);
      expect(completion.code).toBe(0);
      expect(completion.stdout).toContain("mementos");
    }

    const profileSet = await cli([
      "--json",
      "--url",
      baseUrl,
      "--token",
      token,
      "profile",
      "set",
      "--name",
      "local",
    ]);
    expect(profileSet.code).toBe(0);
    const profileList = JSON.parse((await cli(["--json", "profile", "list"])).stdout) as {
      name: string;
      url: string;
    }[];
    expect(profileList.some((p) => p.name === "local")).toBe(true);
  }, 180_000);
});
