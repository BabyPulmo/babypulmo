import { NextRequest, NextResponse } from "next/server";
import { classifyCough } from "@/lib/classifier";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 30;

// Proxy endpoint: takes a public/signed audio URL, returns classifier output.
// Useful for direct testing without WhatsApp; the production path is /api/webhook/whatsapp.
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "classify", 10, 60_000);
  if (limited) return limited;
  try {
    const { audio_url } = await req.json();
    if (!audio_url) {
      return NextResponse.json({ error: "audio_url required" }, { status: 400 });
    }
    // Only our own Supabase Storage signed URLs: the classifier fetches this
    // URL server-side, so arbitrary hosts would make it an open proxy.
    if (!isOwnStorageUrl(String(audio_url))) {
      return NextResponse.json({ error: "audio_url must be a Baby Pulmo storage URL" }, { status: 400 });
    }
    const result = await classifyCough(audio_url);
    return NextResponse.json(result);
  } catch (err: any) {
    console.error("[/api/classify]", err);
    return NextResponse.json({ error: err.message ?? "classification failed" }, { status: 500 });
  }
}

function isOwnStorageUrl(raw: string): boolean {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" && u.host === new URL(base).host && u.pathname.startsWith("/storage/v1/");
  } catch {
    return false;
  }
}
