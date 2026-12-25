import { NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { findNearestChw } from "@/lib/escalation";
import {
  MAX_AGE_MONTHS, decideImciCheck, isPlausibleBreathCount, signsForAge, type DangerSignId, type ImciDecision
} from "@/lib/imci-check";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase";
import { getImciGuidanceBangla, synthesizeBanglaCached } from "@/lib/tts";

export const runtime = "nodejs";
export const maxDuration = 30;

// Backend for /demo: fixed WHO IMCI-based rules, draft Bangla guidance, an audit row and a
// demo alert on /chw. No recording is received; cough detection runs in the browser.
export interface DemoCheckResult extends ImciDecision {
  breathsPerMin: number | null;
  banglaText: string;
  audioUrl: string | null;
  escalatedTo: string | null;
}

const bad = (error: string) => NextResponse.json({ error }, { status: 400 });

export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "demo-check", 10, 60_000);
  if (limited) return limited;

  let body: Record<string, unknown> | null;
  try {
    body = await req.json();
  } catch {
    return bad("Invalid request.");
  }
  const { ageMonths, breathsPerMin, coughHeard } = body ?? {};
  if (typeof ageMonths !== "number" || !Number.isInteger(ageMonths) || ageMonths < 0 || ageMonths > MAX_AGE_MONTHS) {
    return bad(`Age must be between 0 and ${MAX_AGE_MONTHS} months.`);
  }
  // Every question needs a yes or no, so a skipped one can never look like "no".
  const answers = (body?.answers ?? {}) as Record<string, unknown>;
  const signs = signsForAge(ageMonths);
  if (signs.some((s) => typeof answers[s.id] !== "boolean")) return bad("Please answer every question.");
  const dangerSigns: DangerSignId[] = signs.filter((s) => answers[s.id] === true).map((s) => s.id);

  // A danger sign decides the result on its own, so a miscount must not hold it up.
  const counted = typeof breathsPerMin === "number" && isPlausibleBreathCount(breathsPerMin);
  if (!counted && breathsPerMin !== null && dangerSigns.length === 0) {
    return bad("That breathing count does not look right. Please count again.");
  }
  const rate = counted ? breathsPerMin : null;
  const decision = decideImciCheck({ ageMonths, breathsPerMin: rate, dangerSigns });
  const banglaText = getImciGuidanceBangla(decision);

  const [audioUrl, escalatedTo] = await Promise.all([
    synthesizeBanglaCached(banglaText).then((r) => r.url || null, (e: Error) => {
      console.warn("[demo-check] tts skipped:", e.message);
      return null;
    }),
    decision.mustEscalate ? createDemoAlert(decision) : null,
    audit({
      eventType: "imci_check_complete",
      payload: {
        source: "web_demo",
        profileAgeMonths: ageMonths,
        breathsPerMin: rate,
        dangerSigns,
        coughHeard: typeof coughHeard === "boolean" ? coughHeard : null,
        severity: decision.severity,
        mustEscalate: decision.mustEscalate,
        decisionReason: decision.reason
      }
    })
  ]);

  const result: DemoCheckResult = { ...decision, breathsPerMin: rate, banglaText, audioUrl, escalatedTo };
  return NextResponse.json(result);
}

// Returns who was alerted, or null when the alert could not be saved.
async function createDemoAlert(decision: ImciDecision): Promise<string | null> {
  try {
    const chw = await findNearestChw();
    const { error } = await supabaseAdmin.from("alerts").insert({
      chw_id: chw?.id ?? null,
      severity: decision.severity,
      status: "pending",
      is_demo: true
    });
    if (error) throw new Error(error.message);
    return chw?.name ?? "the nearest health worker";
  } catch (e) {
    console.warn("[demo-check] alert skipped:", e instanceof Error ? e.message : e);
    return null;
  }
}
