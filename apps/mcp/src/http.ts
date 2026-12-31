import { createServer } from "node:http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createMementosClient } from "@mementos/client";
import { createMcpServer, type Scope } from "./server.js";
import { isOriginAllowed } from "./origin.js";

const host = process.env.MCP_HOST ?? "127.0.0.1";
const port = Number(process.env.MCP_PORT ?? "8788");

const httpServer = createServer(async (req, res) => {
  if (!isOriginAllowed(req.headers.origin)) {
    res.writeHead(403, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { code: "forbidden", message: "Origin not allowed" } }));
    return;
  }
  const auth = req.headers.authorization ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : process.env.MEMENTOS_TOKEN;
  const client = createMementosClient({ baseUrl: process.env.MEMENTOS_URL, token });
  const scopes = (process.env.MEMENTOS_SCOPES ?? "read,write")
    .split(",")
    .map((s) => s.trim()) as Scope[];
  const mcp = createMcpServer({ client, scopes });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    void transport.close();
    void mcp.close();
  });
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = chunks.length > 0 ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : undefined;
    await mcp.connect(transport);
    await transport.handleRequest(req, res, body);
  } catch (error) {
    if (!res.headersSent) {
      res.writeHead(400, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          error: {
            code: "bad_request",
            message: error instanceof Error ? error.message : "Invalid request",
          },
        }),
      );
    }
  }
});

httpServer.listen(port, host, () => {
  console.error(`Mementos MCP HTTP listening on http://${host}:${port}`);
});
