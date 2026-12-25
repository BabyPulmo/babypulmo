import { createHash } from "crypto";
import { supabaseAdmin } from "./supabase";
import type { ImciDecision } from "./imci-check";
import type { CoughClass, Severity } from "./types";

const GCP_TTS_API_KEY = process.env.GCP_TTS_API_KEY;
const GCP_TTS_VOICE = process.env.GCP_TTS_VOICE || "bn-IN-Wavenet-A";
const CACHE_BUCKET = process.env.TTS_CACHE_BUCKET || "recordings";
const CACHE_PREFIX = "tts-cache";

// Bangla guidance scripts for the 7 (class, severity) tuples the rules layer can
// produce. Loaded at module init from STOCK_BANGLA_JSON env var (private content,
// clinician-reviewed). See BabyPulmo/clinical-content repo for the canonical
// values. If unset, getGuidanceBangla falls back to the fixed GENERIC_BANGLA text.
// No AI model ever writes guidance.
function loadStockBangla(): Partial<Record<`${CoughClass}:${Severity}`, string>> {
  const raw = process.env.STOCK_BANGLA_JSON;
  if (!raw) {
    if (process.env.NODE_ENV !== "test") {
      console.warn("[tts] STOCK_BANGLA_JSON not set — using the generic Bangla text");
    }
    return {};
  }
  try {
    return JSON.parse(raw) as Partial<Record<`${CoughClass}:${Severity}`, string>>;
  } catch (e) {
    console.error("[tts] STOCK_BANGLA_JSON parse error:", e);
    return {};
  }
}

export const STOCK_BANGLA = loadStockBangla();

export function getStockBangla(c: CoughClass, s: Severity): string | null {
  return STOCK_BANGLA[`${c}:${s}` as keyof typeof STOCK_BANGLA] ?? null;
}

// Fallbacks are pre-rendered into the audio cache alongside the stock scripts
// (scripts/tts-manifest.ts), so they play as audio even with no TTS provider.
export const GENERIC_BANGLA =
  "এই মুহূর্তে নির্দিষ্ট নির্দেশনা পাওয়া যায়নি — নিকটস্থ স্বাস্থ্যকর্মীর সঙ্গে যোগাযোগ করুন।";

// Played when fast breathing alone triggers the escalation. The per-class scripts
// do not fit: "normal" says nothing is wrong. DRAFT, not clinician-reviewed.
export const FAST_BREATHING_BANGLA =
  "আপনার শিশু স্বাভাবিকের চেয়ে দ্রুত শ্বাস নিচ্ছে বলে মনে হচ্ছে। এটি নিউমোনিয়ার লক্ষণ হতে পারে। আজই শিশুকে নিকটস্থ স্বাস্থ্যকর্মীর কাছে নিয়ে যান। শিশু খেতে না পারলে, খিঁচুনি হলে, নিস্তেজ হয়ে পড়লে বা শ্বাস নেওয়ার সময় বুক দেবে গেলে এখনই হাসপাতালে নিন। জরুরি প্রয়োজনে ৯৯৯ নম্বরে কল করুন।";

// Guidance for the WHO IMCI-based check (lib/imci-check.ts). DRAFTS, not clinician-reviewed.
export const HOSPITAL_NOW_BANGLA =
  "আপনার শিশুর মধ্যে বিপদের লক্ষণ রয়েছে। দেরি না করে এখনই শিশুকে নিকটস্থ হাসপাতালে নিয়ে যান। শিশু খেতে পারলে পথে বুকের দুধ খাওয়ানো চালিয়ে যান এবং শিশুকে উষ্ণ রাখুন। জরুরি প্রয়োজনে ৯৯৯ নম্বরে কল করুন।";

export const HEALTH_WORKER_TODAY_BANGLA =
  "আজই শিশুকে নিকটস্থ স্বাস্থ্যকর্মীর কাছে নিয়ে গিয়ে পরীক্ষা করান। শিশু খেতে না পারলে, খিঁচুনি হলে, নিস্তেজ হয়ে পড়লে বা শ্বাস নেওয়ার সময় বুক দেবে গেলে এখনই হাসপাতালে নিন। জরুরি প্রয়োজনে ৯৯৯ নম্বরে কল করুন।";

export const HOME_CARE_BANGLA =
  "আপনার উত্তর অনুযায়ী এখন কোনো বিপদের লক্ষণ বা দ্রুত শ্বাস পাওয়া যায়নি। শিশুকে ঘরে বিশ্রামে রাখুন এবং বারবার বুকের দুধ বা তরল খাবার দিন। শ্বাস দ্রুত হলে, শ্বাস নিতে কষ্ট হলে, জ্বর এলে বা শিশু খেতে না পারলে দ্রুত স্বাস্থ্যকর্মীর কাছে যান। কাশি ১৪ দিনের বেশি থাকলেও স্বাস্থ্যকর্মী দেখান।";

export const SCREENING_UNAVAILABLE_BANGLA =
  "দুঃখিত, এই মুহূর্তে কাশি পরীক্ষার সেবাটি সাময়িকভাবে বন্ধ আছে। আপনার শিশুর দ্রুত শ্বাস, শ্বাসকষ্ট বা জ্বর থাকলে এখনই নিকটস্থ স্বাস্থ্যকর্মী বা হাসপাতালে যোগাযোগ করুন। জরুরি প্রয়োজনে ৯৯৯ নম্বরে কল করুন।";

// The one place that maps a severity decision to the script a caregiver gets.
export function getGuidanceBangla(
  c: CoughClass,
  decision: { severity: Severity; reason: string }
): string {
  if (decision.reason === "tachypnea_override" && decision.severity === "high") {
    return FAST_BREATHING_BANGLA;
  }
  return getStockBangla(c, decision.severity) ?? GENERIC_BANGLA;
}

export function getImciGuidanceBangla({ level, reason }: ImciDecision): string {
  if (level === "hospital_now") return HOSPITAL_NOW_BANGLA;
  if (level === "home_care") return HOME_CARE_BANGLA;
  return reason === "fast_breathing" ? FAST_BREATHING_BANGLA : HEALTH_WORKER_TODAY_BANGLA;
}

export function hashKey(text: string): string {
  return createHash("sha256").update(text.trim()).digest("hex").slice(0, 32);
}

export interface CachedTtsResult {
  url: string;
  cached: boolean;
  bytes: number;
  path: string;
}

// Returns a signed Supabase URL for the Bangla audio of `text`, using
// content-hash caching. Repeated calls with the same `text` skip speech
// synthesis. Pre-warm with `warmStockCache()` on deploy.
export async function synthesizeBanglaCached(text: string): Promise<CachedTtsResult> {
  const key = hashKey(text);
  const path = `${CACHE_PREFIX}/${key}.mp3`;

  const list = await supabaseAdmin.storage
    .from(CACHE_BUCKET)
    .list(CACHE_PREFIX, { search: `${key}.mp3`, limit: 1 });

  const existing = list.data?.[0];
  if (existing) {
    const { data: signed } = await supabaseAdmin.storage
      .from(CACHE_BUCKET)
      .createSignedUrl(path, 3600);
    if (signed?.signedUrl) {
      return {
        url: signed.signedUrl,
        cached: true,
        bytes: (existing.metadata?.size as number | undefined) ?? 0,
        path
      };
    }
  }

  const audio = await synthesizeBangla(text);
  const upload = await supabaseAdmin.storage
    .from(CACHE_BUCKET)
    .upload(path, audio, { contentType: "audio/mpeg", upsert: true });
  if (upload.error) throw upload.error;

  const { data: signed } = await supabaseAdmin.storage
    .from(CACHE_BUCKET)
    .createSignedUrl(path, 3600);

  return {
    url: signed?.signedUrl ?? "",
    cached: false,
    bytes: audio.length,
    path
  };
}

// Pre-synthesizes every stock script so later calls hit the cache.
// Call once after deploy, or from a Next.js setup route.
export async function warmStockCache(): Promise<{ warmed: number; alreadyCached: number }> {
  let warmed = 0;
  let alreadyCached = 0;
  for (const text of Object.values(STOCK_BANGLA)) {
    if (!text) continue;
    const result = await synthesizeBanglaCached(text);
    if (result.cached) alreadyCached++;
    else warmed++;
  }
  return { warmed, alreadyCached };
}

// Raw Google Cloud Text-to-Speech synthesis using the bn-IN WaveNet voice.
// ~$16/1M chars (≈ $0.005 per 300-char Bangla utterance). Most callers should
// use synthesizeBanglaCached instead so repeat scripts cost nothing.
export async function synthesizeBangla(text: string): Promise<Buffer> {
  if (!GCP_TTS_API_KEY) {
    throw new Error(
      "No cached audio for this text and no GCP_TTS_API_KEY — pre-render it with scripts/prerender_tts.py"
    );
  }

  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${GCP_TTS_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input: { text },
        voice: {
          languageCode: "bn-IN",
          name: GCP_TTS_VOICE,
          ssmlGender: "FEMALE"
        },
        audioConfig: {
          audioEncoding: "MP3",
          speakingRate: 0.92,
          pitch: 0
        }
      })
    }
  );

  if (!res.ok) {
    throw new Error(`GCP TTS ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as { audioContent: string };
  return Buffer.from(data.audioContent, "base64");
}
