import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ApiError } from "@mementos/client";
import { createMcpServer, type Scope } from "../src/server.js";
import { isOriginAllowed } from "../src/origin.js";

function fakeClient() {
  const calls: string[] = [];
  const notes: Record<string, any> = {
    n1: {
      id: "n1",
      title: "Alpha",
      markdown: "# Alpha\nsecret\n\n## Details Section\ndetail body\n\n## Other\nother body",
      revision: 2,
    },
    n2: { id: "n2", title: "Beta", markdown: "# Beta", revision: 1 },
  };
  const client: any = {
    calls,
    search: {
      query: async (q: any) => {
        calls.push(`search:${q.q}`);
        return {
          items: [
            {
              noteId: "n1",
              title: "Alpha",
              excerpt: "Alpha",
              rank: 1,
              tags: [],
              links: [],
              updatedAt: "2026-01-01T00:00:00.000Z",
              state: "active",
              projectId: null,
              sectionId: null,
              sectionTitle: null,
            },
          ],
          nextCursor: null,
        };
      },
    },
    notes: {
      get: async (id: string) => {
        if (!notes[id]) throw new ApiError(404, "not_found", "missing");
        return notes[id];
      },
      create: async (input: any) => {
        calls.push("notes.create");
        return { id: "n3", ...input };
      },
      update: async (id: string, input: any) => {
        const current = notes[id];
        if (current && input.expectedRevision !== current.revision)
          throw new ApiError(409, "revision_conflict", "stale", undefined, current);
        calls.push(`notes.update:${id}`);
        return { ...current, ...input };
      },
      archive: async () => ({ ok: true }),
      trash: async () => ({ ok: true }),
      restore: async () => ({ ok: true }),
    },
    tickets: {
      create: async (input: any) => ({ id: "t1", ...input }),
      list: async () => ({ items: [] }),
      update: async (id: string, input: any) => ({ id, ...input }),
      publish: async (id: string, input: any) => {
        calls.push(`publish:${input.dryRun ? "dry" : "real"}`);
        return { dryRun: Boolean(input.dryRun), payload: { title: "T", body: input.body } };
      },
      previewPublish: async (id: string, input: any) => ({
        ok: true,
        warnings: [],
        duplicateCandidates: [],
        body: input.body ?? "",
      }),
    },
    projects: {
      list: async () => ({ items: [] }),
      board: async (id: string) => ({ project: { id }, columns: [], blocked: [] }),
      create: async (input: any) => ({ id: "p1", ...input }),
    },
    study: {
      cards: async () => ({ items: [] }),
      progress: async () => ({
        totals: { cards: 0, active: 0, draft: 0, due: 0, reviews: 0 },
        byTopic: [],
      }),
      createCard: async (input: any) => ({ id: "c1", state: "draft", ...input }),
      review: async (id: string, input: any) => ({ log: { rating: input.rating } }),
      createSession: async (input: any) => ({ id: "s1", ...input }),
      completeSession: async (id: string, _input: any) => ({
        session: { id },
        xpAwarded: 0,
        progress: { reviewed: 0, correct: 0 },
      }),
    },
    planning: {
      today: async () => ({
        date: "2026-01-01",
        tasks: [],
        reminders: [],
        events: [],
        dueReviews: 0,
        recentNotes: [],
      }),
      calendar: async (from: string, to: string) => ({ from, to, days: [] }),
      events: async () => ({ items: [] }),
      tasks: async () => ({ items: [] }),
      createEvent: async (_input: any) => ({ id: "e1", ..._input }),
      createTask: async (input: any) => ({ id: "k1", ...input }),
    },
    integrations: {
      githubTemplates: async (repo: string) => ({ repo, templates: [] }),
      githubImport: async (input: any) => ({
        imported: 0,
        updated: 0,
        skipped: 0,
        templates: [],
        dryRun: input.dryRun,
      }),
      githubSync: async (_input: any) => ({ imported: 0, updated: 0, skipped: 0, errors: [] }),
    },
  };
  return client;
}

async function connect(scopes: Scope[], client = fakeClient()) {
  const server = createMcpServer({ client, scopes });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const mcpClient = new Client({ name: "test", version: "0.1.0" });
  await mcpClient.connect(clientTransport);
  return { mcpClient, client };
}

function textOf(result: any): string {
  return result.content.map((c: any) => c.text ?? "").join("\n");
}

describe("MCP server", () => {
  it("registers the nine PRD tools and enforces batch bounds and schemas", async () => {
    const { mcpClient } = await connect(["read", "write", "publish"]);
    const listed = await mcpClient.listTools();
    expect(listed.tools.map((t) => t.name).sort()).toEqual([
      "archive",
      "calendar",
      "create",
      "github",
      "project",
      "read",
      "search",
      "study",
      "update",
    ]);
    const tooMany = await mcpClient.callTool({
      name: "read",
      arguments: { ids: Array.from({ length: 25 }, (_, i) => `n${i}`) },
    });
    expect(tooMany.isError).toBe(true);
    const tooManyQueries = await mcpClient.callTool({
      name: "search",
      arguments: { queries: ["a", "b", "c", "d", "e", "f"] },
    });
    expect(tooManyQueries.isError).toBe(true);
  });

  it("serves multi-query search and field selection in compact responses", async () => {
    const { mcpClient, client } = await connect(["read"]);
    const result: any = await mcpClient.callTool({
      name: "search",
      arguments: { queries: ["alpha", "beta"], fields: ["noteId", "title"] },
    });
    const data = JSON.parse(textOf(result));
    expect(data.results).toHaveLength(2);
    expect(data.results[0].items[0]).toEqual({ noteId: "n1", title: "Alpha" });
    expect(client.calls).toEqual(["search:alpha", "search:beta"]);
  });

  it("denies writes for read-only tokens and publish for non-publish tokens", async () => {
    const readOnly = await connect(["read"]);
    const denied: any = await readOnly.mcpClient.callTool({
      name: "create",
      arguments: { type: "note", payload: { markdown: "x" } },
    });
    expect(denied.isError).toBe(true);
    expect(textOf(denied)).toContain("forbidden");
    const readWrite = await connect(["read", "write"]);
    const publishDenied: any = await readWrite.mcpClient.callTool({
      name: "github",
      arguments: {
        action: "publish",
        ticketId: "t1",
        expectedRevision: 1,
        body: "x",
        confirm: true,
      },
    });
    expect(publishDenied.isError).toBe(true);
    expect(textOf(publishDenied)).toContain("publish");
    const archiveDenied: any = await connect(["read"]).then((x) =>
      x.mcpClient.callTool({ name: "archive", arguments: { id: "n1", action: "trash" } }),
    );
    expect(archiveDenied.isError).toBe(true);
  });

  it("maps revision conflicts and supports idempotent publish with explicit body (never private note text)", async () => {
    const { mcpClient, client } = await connect(["read", "write", "publish"]);
    const conflict: any = await mcpClient.callTool({
      name: "update",
      arguments: { type: "note", id: "n1", expectedRevision: 1, patch: { markdown: "new" } },
    });
    expect(conflict.isError).toBe(true);
    const payload = JSON.parse(textOf(conflict));
    expect(payload.error.code).toBe("revision_conflict");
    expect(payload.error.current.revision).toBe(2);

    const dry: any = await mcpClient.callTool({
      name: "github",
      arguments: {
        action: "publish",
        ticketId: "t1",
        expectedRevision: 1,
        body: "public text",
        confirm: true,
        dryRun: true,
      },
    });
    expect(JSON.parse(textOf(dry)).dryRun).toBe(true);
    expect(client.calls).toContain("publish:dry");
    const real: any = await mcpClient.callTool({
      name: "github",
      arguments: {
        action: "publish",
        ticketId: "t1",
        expectedRevision: 1,
        body: "public text",
        confirm: true,
      },
    });
    expect(JSON.parse(textOf(real)).payload.body).toBe("public text");
    expect(textOf(real)).not.toContain("# Alpha");
    const preview: any = await mcpClient.callTool({
      name: "github",
      arguments: { action: "preview", ticketId: "t1", body: "public text" },
    });
    expect(JSON.parse(textOf(preview)).ok).toBe(true);
  });

  it("read returns only the requested section and errors for a missing section", async () => {
    const { mcpClient } = await connect(["read"]);
    const bySlug: any = await mcpClient.callTool({
      name: "read",
      arguments: { ids: ["n1"], section: "details-section" },
    });
    expect(bySlug.isError).toBeFalsy();
    const sectioned = JSON.parse(textOf(bySlug));
    expect(sectioned.items).toHaveLength(1);
    expect(sectioned.items[0].section).toBe("Details Section");
    expect(sectioned.items[0].markdown).toContain("detail body");
    expect(sectioned.items[0].markdown).not.toContain("secret");
    expect(sectioned.items[0].markdown).not.toContain("other body");

    const byTitle: any = await mcpClient.callTool({
      name: "read",
      arguments: { ids: ["n1"], section: "DETAILS SECTION" },
    });
    expect(JSON.parse(textOf(byTitle)).items[0].section).toBe("Details Section");

    const missing: any = await mcpClient.callTool({
      name: "read",
      arguments: { ids: ["n1"], section: "nope" },
    });
    expect(missing.isError).toBe(true);
    expect(JSON.parse(textOf(missing)).error.code).toBe("not_found");
  });

  it("creates agent cards as drafts and validates origin allowlist", async () => {
    const { mcpClient } = await connect(["read", "write"]);
    const card: any = await mcpClient.callTool({
      name: "study",
      arguments: { action: "create_card", payload: { front: "Q", back: "A" } },
    });
    expect(JSON.parse(textOf(card)).state).toBe("draft");
    expect(isOriginAllowed("http://127.0.0.1:8787")).toBe(true);
    expect(isOriginAllowed("https://attacker.example")).toBe(false);
    expect(isOriginAllowed("https://allowed.example", "https://allowed.example")).toBe(true);
  });
});
