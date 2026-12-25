import assert from "node:assert/strict";
import { test } from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service";

test("the audit export reads every page, not only the first 1,000 rows", async () => {
  const total = 2300;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const q = new URL(String(input)).searchParams;
    const offset = Number(q.get("offset"));
    const size = Math.min(Number(q.get("limit")), 1000, Math.max(0, total - offset));
    return Response.json(Array.from({ length: size }, (_, i) => ({ id: offset + i })));
  }) as typeof fetch;
  const { fetchAuditPartition } = await import("../scripts/export-audit-parquet");
  const rows = await fetchAuditPartition("2026-01-01", "2026-01-02");
  assert.equal(new Set(rows.map((r) => r.id)).size, total);
});
