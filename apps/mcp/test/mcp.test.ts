import { describe, expect, it } from "vitest";
import { isOriginAllowed } from "../src/origin.js";
import { createMcpServer } from "../src/server.js";

describe("MCP origin and scopes", () => {
  it("allows loopback origins by default and rejects foreign ones", () => {
    expect(isOriginAllowed("http://127.0.0.1:5173")).toBe(true);
    expect(isOriginAllowed("http://localhost:3000")).toBe(true);
    expect(isOriginAllowed(undefined)).toBe(true);
    expect(isOriginAllowed("https://evil.example")).toBe(false);
    expect(isOriginAllowed("https://app.example", "https://app.example")).toBe(true);
  });

  it("registers tools including read scope denial", async () => {
    const calls: string[] = [];
    const client = {
      search: { query: async () => ({ items: [], nextCursor: null }) },
      notes: { get: async () => ({ id: "n1" }), create: async () => { calls.push("create"); return { id: "n2" }; } }
    } as any;
    const server = createMcpServer({ client, scopes: ["read"] });
    const registered = (server as any)._registeredTools;
    expect(Object.keys(registered)).toEqual(expect.arrayContaining(["search", "read", "create", "update", "archive", "project", "study", "calendar", "github"]));
    const createTool = registered["create"];
    const result = await createTool.handler({ type: "note", payload: { markdown: "x" } });
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("forbidden");
    expect(calls).toHaveLength(0);
  });
});
