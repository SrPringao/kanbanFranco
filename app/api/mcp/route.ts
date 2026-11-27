import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp-tools";
import { hasValidBearer } from "@/lib/session";

// Servidor MCP sin estado: un servidor y un transporte por petición.
async function handle(request: Request) {
  if (!(await hasValidBearer(request.headers.get("authorization")))) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32001, message: "No autorizado" }, id: null },
      { status: 401, headers: { "www-authenticate": "Bearer" } },
    );
  }
  const server = buildMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    void server.close();
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
