import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { findNearestChw } from "./escalation";
import { GUIDANCE_NOTICE, MAX_QUESTION_LENGTH, listGuidance, searchGuidance } from "./guidance-search";
import {
  MAX_AGE_MONTHS, MAX_BREATHS, MIN_BREATHS, decideImciCheck, signsForAge, type DangerSignId
} from "./imci-check";

// The three MCP servers hosted at /api/mcp/<name>. They have no login, so they are
// read-only, store nothing, and leave out what the local servers in mcp/ also offer:
// phone numbers, medicine doses and the classifier, which has no trained model yet.

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true } as const;
const reply = (payload: object) => ({ content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] });
const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

// Keeps database and provider details out of public replies.
async function orUnavailable(name: string, run: () => Promise<object>) {
  try {
    return reply(await run());
  } catch (e) {
    console.error(`[mcp] ${name}:`, e instanceof Error ? e.message : e);
    return failure("This service is unavailable right now. Please try again later.");
  }
}

const age = z.number().int().min(0).max(MAX_AGE_MONTHS).describe("Child's age in whole months");

function rulesServer(): McpServer {
  const server = new McpServer({ name: "babypulmo-rules", version: "0.1.0" });
  server.registerTool(
    "check_child",
    {
      title: "Check a child with a cough",
      description:
        "Applies Baby Pulmo's fixed WHO IMCI-based rules to a child under 5 with a cough and returns how urgent it is. No AI model is involved. Ask about every sign; never assume an unanswered one is false. Prototype, not reviewed by a clinician, not a diagnosis.",
      inputSchema: {
        age_months: age,
        breaths_per_minute: z.number().int().min(MIN_BREATHS).max(MAX_BREATHS).nullable()
          .describe("Breaths counted over a full minute while calm, or null if not counted"),
        not_feeding: z.boolean().describe("Cannot drink or breastfeed"),
        vomits_everything: z.boolean().describe("Vomits everything"),
        convulsions: z.boolean().describe("Has had fits during this illness"),
        lethargic: z.boolean().describe("Very sleepy or hard to wake"),
        chest_indrawing: z.boolean().describe("Lower chest pulls in when breathing in"),
        stridor: z.boolean().describe("Harsh noise when breathing in while calm"),
        abnormal_temperature: z.boolean().optional()
          .describe("Feels hot, or unusually cold. Required for a baby under 2 months")
      },
      annotations: { ...READ_ONLY, openWorldHint: false }
    },
    async ({ age_months, breaths_per_minute, ...answers }) => {
      const signs = signsForAge(age_months).map((s) => s.id);
      const missing = signs.filter((id) => answers[id] === undefined);
      if (missing.length > 0) return failure(`Please also answer: ${missing.join(", ")}.`);
      const dangerSigns: DangerSignId[] = signs.filter((id) => answers[id]);
      const decision = decideImciCheck({ ageMonths: age_months, breathsPerMin: breaths_per_minute, dangerSigns });
      return reply({
        level: decision.level,
        severity: decision.severity,
        alert_health_worker: decision.mustEscalate,
        reason: decision.reason,
        danger_signs: dangerSigns,
        notice: "Prototype. Rules not reviewed by a clinician. Not a diagnosis."
      });
    }
  );
  return server;
}

function guidanceServer(): McpServer {
  const server = new McpServer({ name: "babypulmo-guidance", version: "0.1.0" });
  server.registerTool(
    "search_guidance",
    {
      title: "Search child cough guidance",
      description:
        "Finds sample WHO, DGHS and UNICEF guidance passages by meaning, in English or Bangla. Returns an empty list when nothing matches. The question is sent to an outside AI service, so do not include patient details.",
      inputSchema: {
        question: z.string().trim().min(3).max(MAX_QUESTION_LENGTH),
        age_months: age,
        max_results: z.number().int().min(1).max(5).default(3)
      },
      annotations: { ...READ_ONLY, openWorldHint: true }
    },
    ({ question, age_months, max_results }) =>
      orUnavailable("search_guidance", async () => ({
        passages: await searchGuidance(question, age_months, max_results),
        notice: GUIDANCE_NOTICE
      }))
  );
  server.registerTool(
    "list_guidance",
    {
      title: "List guidance passages",
      description: "Lists the title, source and age range of every sample passage.",
      annotations: { ...READ_ONLY, openWorldHint: false }
    },
    () => orUnavailable("list_guidance", async () => ({ passages: await listGuidance(), notice: GUIDANCE_NOTICE }))
  );
  return server;
}

function routingServer(): McpServer {
  const server = new McpServer({ name: "babypulmo-routing", version: "0.1.0" });
  server.registerTool(
    "nearest_health_worker",
    {
      title: "Find the nearest health worker",
      description:
        "Finds the nearest available community health worker to a location. Demo workers only. It does not contact anyone.",
      inputSchema: { latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) },
      annotations: { ...READ_ONLY, openWorldHint: false }
    },
    ({ latitude, longitude }) =>
      orUnavailable("nearest_health_worker", async () => {
        const chw = await findNearestChw(latitude, longitude);
        if (!chw) throw new Error("no health worker returned");
        return {
          // This address is public: never name a real health worker here.
          name: chw.name.includes("(demo)") ? chw.name : "Health worker",
          distance_km: chw.distanceKm,
          notice: "Demo data. No one has been contacted."
        };
      })
  );
  return server;
}

export const MCP_SERVERS: Record<string, () => McpServer> = {
  rules: rulesServer,
  guidance: guidanceServer,
  routing: routingServer
};
