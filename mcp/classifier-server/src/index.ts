#!/usr/bin/env node
// Baby Pulmo Classifier MCP Server
// ────────────────────────────────────────────────────────────────────────────
// Exposes Baby Pulmo's three runtime primitives as MCP tools over stdio so
// any MCP-capable client (Claude Desktop, Cursor, Continue, a hospital EHR
// integration agent) can drive them.
//
//   • classify_cough         — pediatric cough → 6-class + confidence + RR
//   • score_severity         — multi-modal severity decision (audio + RR +
//                              ChildProfile + optional CXR finding)
//   • find_nearest_chw       — PostGIS-backed nearest Community Health Worker
//
// Same backing endpoints as the production webhook — this server is a thin
// MCP adapter, not a re-implementation. Reuse across clients means a single
// versioned classifier surface for every downstream consumer.

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { decideSeverityMultiModal } from "../../../lib/claude";
import { toRuntimeClass } from "../../../lib/classifier";
import type { ClassificationResult } from "../../../lib/types";

const CLASSIFIER_ENDPOINT = process.env.CLASSIFIER_ENDPOINT;
const CLASSIFIER_API_KEY = process.env.CLASSIFIER_API_KEY;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

const COUGH_CLASSES = [
  "healthy",
  "common_cold",
  "bronchiolitis",
  "pneumonia",
  "asthma",
  "croup"
] as const;

const TOOLS: Tool[] = [
  {
    name: "classify_cough",
    description:
      "Run the Baby Pulmo Wav2Vec2 pediatric cough classifier on a 30-second voice note. Returns 6-class probabilities (healthy / common_cold / bronchiolitis / pneumonia / asthma / croup), confidence, Grad-CAM heatmap URL, and an automatically-measured respiratory rate (breaths/min). Audio expected as a signed HTTPS URL to a WAV / OGG / MP3 file.",
    inputSchema: {
      type: "object",
      properties: {
        audio_url: {
          type: "string",
          description: "Signed HTTPS URL to the 30-second voice note."
        }
      },
      required: ["audio_url"]
    }
  },
  {
    name: "score_severity",
    description:
      "Apply Baby Pulmo's deterministic, rules-gated multi-modal severity decision over (cough class + confidence + breathsPerMin + ChildProfile + optional CXR finding). Returns one of {critical / high / moderate / low} severity, a recommended action, an escalation boolean, and a reason code (audio_class / tachypnea_override / cxr_override / fail_closed_default). NO LLM is invoked — this is the same deterministic function the production webhook uses, exposed for integration testing and clinical-assistant tooling.",
    inputSchema: {
      type: "object",
      properties: {
        cough_class: { type: "string", enum: COUGH_CLASSES as unknown as string[] },
        confidence: { type: "number", description: "0.0 to 1.0" },
        breaths_per_min: {
          type: ["number", "null"],
          description:
            "Auto-measured respiratory rate; null when audio too noisy to count."
        },
        age_months: { type: "number" },
        fever: { type: "boolean" },
        cxr_pneumonia_prob: {
          type: ["number", "null"],
          description: "Optional chest X-ray pneumonia probability if a CXR was uploaded."
        },
        cxr_consolidation_prob: {
          type: ["number", "null"],
          description: "Optional chest X-ray consolidation probability."
        }
      },
      required: ["cough_class", "confidence", "age_months"]
    }
  },
  {
    name: "find_nearest_chw",
    description:
      "PostGIS Haversine lookup for the nearest available Community Health Worker to a (lat, lon) coordinate, or an empty list if that worker is outside the given radius. Used by the production webhook's escalation path; exposed here so investigation tooling (Claude Desktop, hospital ER assistants) can run the same query.",
    inputSchema: {
      type: "object",
      properties: {
        lat: { type: "number" },
        lon: { type: "number" },
        radius_km: { type: "number", default: 25 }
      },
      required: ["lat", "lon"]
    }
  }
];

const server = new Server(
  { name: "babypulmo-classifier", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    if (name === "classify_cough") {
      const { audio_url } = z.object({ audio_url: z.string().url() }).parse(args);
      return jsonResult(await callClassifier(audio_url));
    }
    if (name === "score_severity") {
      return jsonResult(scoreSeverity(args));
    }
    if (name === "find_nearest_chw") {
      const { lat, lon, radius_km } = z
        .object({
          lat: z.number(),
          lon: z.number(),
          radius_km: z.number().default(25)
        })
        .parse(args);
      return jsonResult(await findNearestChw(lat, lon, radius_km));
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

async function callClassifier(audioUrl: string) {
  if (!CLASSIFIER_ENDPOINT) {
    return mockClassification(audioUrl);
  }
  const res = await fetch(CLASSIFIER_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(CLASSIFIER_API_KEY ? { Authorization: `Bearer ${CLASSIFIER_API_KEY}` } : {})
    },
    body: JSON.stringify({ audio_url: audioUrl })
  });
  if (!res.ok) throw new Error(`classifier ${res.status}: ${await res.text()}`);
  return await res.json();
}

function mockClassification(audioUrl: string) {
  return {
    class: "pneumonia",
    confidence: 0.71,
    class_probs: {
      healthy: 0.02,
      common_cold: 0.06,
      bronchiolitis: 0.12,
      pneumonia: 0.71,
      asthma: 0.06,
      croup: 0.03
    },
    breaths_per_min: 52,
    rr_confidence: "medium",
    model_version: "mock-v0",
    audio_url: audioUrl
  };
}

const SeverityArgs = z.object({
  cough_class: z.string(),
  confidence: z.number().min(0).max(1),
  breaths_per_min: z.number().positive().nullish(),
  age_months: z.number().min(0),
  fever: z.boolean().optional(),
  cxr_pneumonia_prob: z.number().min(0).max(1).nullish(),
  cxr_consolidation_prob: z.number().min(0).max(1).nullish()
});

// Calls the app's own rules, so partners always see the decision caregivers would get.
function scoreSeverity(args: unknown) {
  const a = SeverityArgs.parse(args);
  const hasCxr = a.cxr_pneumonia_prob != null || a.cxr_consolidation_prob != null;
  const decision = decideSeverityMultiModal({
    classification: {
      class: toRuntimeClass(a.cough_class),
      confidence: a.confidence,
      classProbs: {} as ClassificationResult["classProbs"],
      modelVersion: "mcp",
      inferenceMs: 0
    },
    profile: { ageMonths: a.age_months, sex: "O", fever: a.fever },
    breathsPerMin: a.breaths_per_min ?? null,
    cxr: hasCxr
      ? {
          pneumoniaProb: a.cxr_pneumonia_prob ?? 0,
          consolidationProb: a.cxr_consolidation_prob ?? 0,
          noFindingProb: 0
        }
      : null
  });
  return {
    severity: decision.severity,
    recommended_action: decision.recommendedAction,
    must_escalate: decision.mustEscalate,
    reason: decision.reason
  };
}

async function findNearestChw(lat: number, lon: number, radiusKm: number) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return [
      {
        chw_id: "demo-chw-1",
        chw_name: "Demo CHW (Bogura)",
        chw_whatsapp: "8801711111111",
        distance_km: 3.2
      }
    ];
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/find_nearest_chw`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`
    },
    body: JSON.stringify({ caregiver_lat: lat, caregiver_lon: lon })
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const rows = (await res.json()) as { distance_km: number }[];
  return rows.filter((r) => Number(r.distance_km) <= radiusKm);
}

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("[babypulmo-classifier-mcp] ready on stdio");
