import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { NextRequest, NextResponse } from "next/server";
import { MCP_SERVERS } from "@/lib/mcp-public";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

// Stateless: every request gets its own server, so there are no sessions to keep.
export async function POST(req: NextRequest, { params }: { params: { server: string } }) {
  if (!Object.hasOwn(MCP_SERVERS, params.server)) {
    return NextResponse.json({ error: "Unknown MCP server." }, { status: 404 });
  }
  const limited = rateLimit(req, "mcp", 60, 60_000);
  if (limited) return limited;

  const server = MCP_SERVERS[params.server]();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true
  });
  await server.connect(transport);
  try {
    return await transport.handleRequest(req);
  } finally {
    await server.close();
  }
}

// No event stream and no sessions, as the MCP specification allows.
const notAllowed = () =>
  NextResponse.json({ error: "Use POST. This is an MCP server address." }, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
