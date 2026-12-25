/** @type {import('next').NextConfig} */

// Content-Security-Policy. Allows exactly what the app loads:
//  - Supabase REST/Storage/Realtime (lib/supabase.ts, app/chw/page.tsx, signed audio URLs)
//  - Fonts are self-hosted via next/font (app/layout.tsx), so no font CDN
//  - DuckDB-WASM bundles from jsDelivr (app/docs/sections/AuditAnalytics.tsx)
// 'unsafe-inline' scripts are required by Next.js 14 inline bootstrap scripts
// without a nonce setup.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host
  : "*.supabase.co";

const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  `media-src 'self' blob: https://${supabase}`,
  `connect-src 'self' https://${supabase} wss://${supabase} https://cdn.jsdelivr.net`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join("; ");

const nextConfig = {
  reactStrictMode: true,
  output: "standalone",
  poweredByHeader: false,
  // The app does not use next/image. This turns off the /_next/image endpoint, which has
  // known remote code execution flaws in this Next.js version.
  images: { unoptimized: true },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" }
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: csp }] }];
  }
};

module.exports = nextConfig;
