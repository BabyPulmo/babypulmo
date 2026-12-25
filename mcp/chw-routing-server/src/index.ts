#!/usr/bin/env node
// Baby Pulmo CHW Routing MCP Server
// ────────────────────────────────────────────────────────────────────────────
// Exposes Community Health Worker geo-routing as MCP tools so partner systems
// (BRAC operations dashboard, Bangladesh DGHS district health planning,
// telemedicine triage apps) can find the nearest worker or the least busy one in a
// district. Reads the same chws and alerts tables as the app.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const TOOLS: Tool[] = [
  {
    name: "nearest_chw",
    description:
      "Finds the nearest available Community Health Workers to a (lat, lon) coordinate within `radius_km`. Returns CHWs ranked by distance, with their number of open alerts.",
    inputSchema: {
      type: "object",
      properties: {
        lat: { type: "number" },
        lon: { type: "number" },
        radius_km: { type: "number", default: 25 },
        max_results: { type: "number", default: 5 }
      },
      required: ["lat", "lon"]
    }
  },
  {
    name: "chw_load_balance",
    description:
      "Returns CHWs across a named district, ordered by current case load ascending. Used by partner-system batch dispatch where geo-distance is less important than equalizing CHW workload.",
    inputSchema: {
      type: "object",
      properties: {
        district: { type: "string" },
        max_results: { type: "number", default: 10 }
      },
      required: ["district"]
    }
  }
];

const server = new Server(
  { name: "babypulmo-chw-routing", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    if (name === "nearest_chw") {
      const p = z
        .object({
          lat: z.number(),
          lon: z.number(),
          radius_km: z.number().default(25),
          max_results: z.number().default(5)
        })
        .parse(args);
      return jsonResult(await nearestChw(p.lat, p.lon, p.radius_km, p.max_results));
    }
    if (name === "chw_load_balance") {
      const p = z
        .object({
          district: z.string(),
          max_results: z.number().default(10)
        })
        .parse(args);
      return jsonResult(await chwLoadBalance(p.district, p.max_results));
    }
    return errorResult(`unknown tool: ${name}`);
  } catch (e) {
    return errorResult(e instanceof Error ? e.message : String(e));
  }
});

function jsonResult(payload: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }]
  };
}
function errorResult(msg: string) {
  return {
    isError: true,
    content: [{ type: "text" as const, text: msg }]
  };
}

async function nearestChw(
  lat: number,
  lon: number,
  radiusKm: number,
  maxResults: number
) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return [
      {
        id: "demo-chw-1",
        name: "Demo CHW (Bogura)",
        district: "Bogura",
        whatsapp_number: "8801711111111",
        distance_km: 3.2,
        active_cases: 4
      },
      {
        id: "demo-chw-2",
        name: "Demo CHW (Sherpur)",
        district: "Sherpur",
        whatsapp_number: "8801822222222",
        distance_km: 8.1,
        active_cases: 2
      }
    ].slice(0, maxResults);
  }
  const chws = await availableChws();
  return chws
    .map(({ location, ...chw }) => {
      const point = parsePoint(location);
      return { ...chw, distance_km: distanceKm(lat, lon, point.lat, point.lon) };
    })
    .filter((c) => c.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, maxResults);
}

async function chwLoadBalance(district: string, maxResults: number) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return [
      { id: "demo-chw-2", name: "Demo CHW (Sherpur)", district, active_cases: 2 },
      { id: "demo-chw-1", name: "Demo CHW (Bogura)", district, active_cases: 4 }
    ].slice(0, maxResults);
  }
  const chws = await availableChws(district);
  return chws
    .map(({ location: _location, ...chw }) => chw)
    .sort((a, b) => a.active_cases - b.active_cases)
    .slice(0, maxResults);
}

interface ChwRow {
  id: string;
  name: string;
  district: string;
  whatsapp_number: string;
  location: string; // PostGIS point as hex EWKB
  active_cases: number;
}

const PAGE_SIZE = 1000; // Supabase returns at most this many rows per request

// Active cases are alerts not yet resolved.
async function availableChws(district?: string): Promise<ChwRow[]> {
  const rows: ChwRow[] = [];
  for (;;) {
    const query = new URLSearchParams({
      select: "id,name,district,whatsapp_number,location,alerts(count)",
      available: "is.true",
      "alerts.status": "in.(pending,acknowledged)",
      order: "id",
      limit: String(PAGE_SIZE),
      offset: String(rows.length)
    });
    if (district) query.set("district", `eq.${district}`);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/chws?${query}`, {
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
      }
    });
    if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
    const page = (await res.json()) as (Omit<ChwRow, "active_cases"> & { alerts: { count: number }[] })[];
    rows.push(...page.map(({ alerts, ...chw }) => ({ ...chw, active_cases: alerts[0]?.count ?? 0 })));
    if (page.length < PAGE_SIZE) return rows;
  }
}

// Hex EWKB point: byte order (1), type (4), SRID (4), longitude (8), latitude (8).
function parsePoint(hex: string): { lat: number; lon: number } {
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 25) throw new Error("unexpected location format");
  const littleEndian = buf[0] === 1;
  const read = (at: number) => (littleEndian ? buf.readDoubleLE(at) : buf.readDoubleBE(at));
  return { lon: read(9), lat: read(17) };
}

// Great-circle distance, rounded to 10 m.
function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a))) * 100) / 100;
}

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[babypulmo-chw-routing-mcp] ready on stdio");
