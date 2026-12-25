import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// Returns the signed URL of the latest Parquet audit_log partition for the
// DuckDB-WASM analytics cell. The manifest.json is written by
// scripts/export-audit-parquet.ts on every export.

export const runtime = "nodejs";
// Without this Next prerenders the GET at build time and serves that answer
// (a 404 before the first export) until the next deploy.
export const dynamic = "force-dynamic";

export async function GET() {
  const bucket = process.env.AUDIT_PARQUET_BUCKET || "lakehouse";
  try {
    const { data: file } = await supabaseAdmin.storage
      .from(bucket)
      .download("audit_log/manifest.json");
    if (!file) {
      return NextResponse.json({ error: "manifest not found" }, { status: 404 });
    }
    const manifest = JSON.parse(await file.text()) as { latest?: string };
    if (!manifest.latest) {
      return NextResponse.json({ error: "manifest empty" }, { status: 404 });
    }
    const { data: signed } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUrl(manifest.latest, 3600);
    return NextResponse.json({ url: signed?.signedUrl ?? null });
  } catch (e) {
    console.error("[audit-manifest]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "analytics unavailable" }, { status: 500 });
  }
}
