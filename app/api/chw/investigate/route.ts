import { NextRequest, NextResponse } from "next/server";
import { graph } from "@/agents/chw-investigate/graph";
import { rateLimit } from "@/lib/rate-limit";

// CHW Investigation API — drives the LangGraph agent in
// agents/chw-investigate/graph.ts. The agent answers from one sample case and
// reads only the sample guidance passages. Questions are not recorded.

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Each call can spend LLM tokens; this page has no login yet.
  const limited = rateLimit(req, "chw-investigate", 5, 10 * 60_000);
  if (limited) return limited;
  const body = (await req.json()) as { question?: string };
  if (!body.question) {
    return NextResponse.json({ error: "question required" }, { status: 400 });
  }
  try {
    const result = await graph.invoke({ question: body.question } as Parameters<
      typeof graph.invoke
    >[0]);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[/api/chw/investigate]", message);
    return NextResponse.json({ error: "Investigation failed. Please try again later." }, { status: 500 });
  }
}
