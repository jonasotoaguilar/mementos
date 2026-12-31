import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createMementosClient } from "@mementos/client";
import { createMcpServer, type Scope } from "./server.js";

const client = createMementosClient({
  baseUrl: process.env.MEMENTOS_URL,
  token: process.env.MEMENTOS_TOKEN,
});
const scopes = (process.env.MEMENTOS_SCOPES ?? "read,write")
  .split(",")
  .map((s) => s.trim()) as Scope[];
const server = createMcpServer({ client, scopes });
await server.connect(new StdioServerTransport());
