import { NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { claimMessage, releaseMessage } from "@/lib/idempotency";
import { ERROR_BANGLA, handleMessage } from "@/lib/screening";
import { extractMessages, sendText, verifyMetaSignature, type MetaMessage } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 60;

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ?? "";

// Meta webhook verification handshake (configured once in Meta App Dashboard).
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const mode = params.get("hub.mode");
  const token = params.get("hub.verify_token");
  const challenge = params.get("hub.challenge");
  if (mode === "subscribe" && VERIFY_TOKEN && token === VERIFY_TOKEN && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"))) {
    return new NextResponse("invalid signature", { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new NextResponse("invalid json", { status: 400 });
  }

  let allAnswered = true;
  for (const msg of extractMessages(payload)) {
    if (!(await processOnce(msg))) allAnswered = false;
  }
  // An error status makes Meta deliver again; messages already handled are then skipped.
  return allAnswered
    ? new NextResponse("ok", { status: 200 })
    : new NextResponse("temporary failure", { status: 500 });
}

// Returns false only when the sender got no answer at all, so a retry is worthwhile.
async function processOnce(msg: MetaMessage): Promise<boolean> {
  if (!(await claimMessage(msg.id))) return true;
  try {
    await handleMessage(msg);
    return true;
  } catch (err) {
    console.error("[whatsapp webhook] error", err);
    await audit({
      eventType: "message_failed",
      payload: { error: err instanceof Error ? err.message : String(err), messageId: msg.id }
    });
  }
  try {
    await sendText(msg.from, ERROR_BANGLA);
    return true;
  } catch (err) {
    console.error("[whatsapp webhook] error reply failed", err);
    await releaseMessage(msg.id);
    return false;
  }
}
