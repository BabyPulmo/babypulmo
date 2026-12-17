import { NextRequest, NextResponse } from "next/server";

// Fixed-window, in-memory rate limiter for the public API routes. The site runs
// as one container (deploy/docker-compose.yml), so per-process memory is enough
// to stop casual abuse of the classifier, storage and LLM-backed endpoints.
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientIp(req: NextRequest): string {
  // nginx (deploy/nginx-host/babypulmo.com.conf) sets X-Real-IP to the peer address.
  return (
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

// Returns a 429 response when the caller is over `limit` requests per
// `windowMs` for this route, or null when the request may proceed.
export function rateLimit(
  req: NextRequest,
  route: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const now = Date.now();
  if (buckets.size > 10_000) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
  }
  const key = `${route}:${clientIp(req)}`;
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  b.count += 1;
  if (b.count <= limit) return null;
  const retryAfter = Math.ceil((b.resetAt - now) / 1000);
  return NextResponse.json(
    { error: "Too many requests. Please wait and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } }
  );
}
