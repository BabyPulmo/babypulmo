// The WhatsApp screening flow, one function per step. app/api/webhook/whatsapp/route.ts
// checks and unpacks the request, then calls handleMessage for each message.
// Fixed rules and pre-written text only; no LLM (ARCHITECTURE.md §3).
import { audit } from "./audit";
import { decideSeverityMultiModal, type SeverityDecision } from "./claude";
import { classifyCough } from "./classifier";
import { findNearestChw } from "./escalation";
import { retrieveImci } from "./rag";
import { supabaseAdmin } from "./supabase";
import { SCREENING_UNAVAILABLE_BANGLA, getGuidanceBangla, synthesizeBanglaCached } from "./tts";
import type { ChildProfile, ClassificationResult } from "./types";
import { downloadMedia, sendAudio, sendText, type MetaMessage } from "./whatsapp";
import { parseAgeMonths, transcribeBangla } from "./whisper";

const GREETING_BANGLA =
  "Assalamu alaikum! Ami Baby Pulmo. Apnar shishur cough-er 30 second voice record-kore amake pathan. Ami 10 second-er moddhe bole debo ki problem ache. (Disclaimer: Ei tothyo doctor-er bikolpo noy. Joruri obostha-ye 999 kol korun.)";

export const ERROR_BANGLA =
  "Drukito ekti problem holo. Onugroho kore abar try korun. Joruri obostha-ye 999 kol korun.";

// Drafts, not reviewed by a clinician or a native-speaking editor.
const ASK_AGE_BANGLA = "শিশুর বয়স কত মাস বা কত বছর, তা লিখে পাঠান। যেমন: \"৮ মাস\" বা \"২ বছর\"।";
const LOCATION_SAVED_BANGLA = "ধন্যবাদ! আপনার অবস্থান সংরক্ষণ করা হয়েছে। এখন শিশুর ৩০ সেকেন্ডের কাশির voice note পাঠান।";
const OVER_FIVE_BANGLA =
  "এই সেবাটি ৫ বছরের কম বয়সী শিশুদের জন্য। আপনার শিশু অসুস্থ হলে নিকটস্থ স্বাস্থ্যকর্মীর সঙ্গে যোগাযোগ করুন। জরুরি প্রয়োজনে ৯৯৯ নম্বরে কল করুন।";

// Used for the rules when the child's age is not known.
const DEFAULT_CHILD: ChildProfile = { ageMonths: 12, sex: "O" };

interface LatLon {
  lat: number;
  lon: number;
}

export async function handleMessage(msg: MetaMessage): Promise<void> {
  const caregiverId = await upsertCaregiver(msg.from);
  if (msg.type === "audio" && msg.audio) return handleAudio(msg.from, caregiverId, msg.audio.id);
  if (msg.type === "location" && msg.location) return handleLocation(msg.from, caregiverId, msg.location);

  const text = msg.type === "text" ? (msg.text?.body ?? "") : "";
  const ageMonths = parseAgeMonths(text);
  if (ageMonths !== null) return saveAge(msg.from, caregiverId, ageMonths);
  if (/^\s*[\d০-৯]+\s*$/.test(text)) return sendText(msg.from, ASK_AGE_BANGLA);

  await sendText(msg.from, GREETING_BANGLA);
  await audit({ eventType: "whatsapp_greeting_sent", payload: { from: msg.from }, caregiverId });
}

// ─── Onboarding ─────────────────────────────────────────────────────────────

async function saveAge(from: string, caregiverId: string, ageMonths: number): Promise<void> {
  const profile: ChildProfile = { ageMonths, sex: "O" };
  const { error } = await supabaseAdmin
    .from("caregivers")
    .update({ child_profile_json: profile })
    .eq("id", caregiverId);
  if (error) throw new Error(`saving the child's age failed: ${error.message}`);
  await sendText(from, ageMonths >= 60 ? OVER_FIVE_BANGLA : ageSavedText(ageMonths));
}

function ageSavedText(ageMonths: number): string {
  return (
    `ধন্যবাদ! আপনার শিশুর বয়স ${ageMonths} মাস হিসেবে সংরক্ষণ করা হলো। ভুল হলে সঠিক বয়স আবার লিখে পাঠান। ` +
    "নিকটস্থ স্বাস্থ্যকর্মী খুঁজে পেতে WhatsApp থেকে আপনার location পাঠান। এরপর শিশুর ৩০ সেকেন্ডের কাশির voice note পাঠান।"
  );
}

async function handleLocation(
  from: string,
  caregiverId: string,
  { latitude, longitude }: { latitude: number; longitude: number }
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("caregivers")
    .update({ latitude, longitude })
    .eq("id", caregiverId);
  if (error) throw new Error(`saving the location failed: ${error.message}`);
  await sendText(from, LOCATION_SAVED_BANGLA);
}

// A first voice note may be the caregiver saying the child's age. Returns true if it was.
async function captureSpokenAge(from: string, caregiverId: string, audioUrl: string): Promise<boolean> {
  let transcript: string;
  try {
    transcript = (await transcribeBangla(audioUrl)).text;
  } catch (err) {
    console.warn("[onboarding] speech recognition failed, treating as a cough", err);
    return false;
  }
  const ageMonths = parseAgeMonths(transcript);
  if (ageMonths === null) return false;
  await saveAge(from, caregiverId, ageMonths);
  await audit({ eventType: "onboarding_asr_age_captured", payload: { ageMonths, transcript }, caregiverId });
  return true;
}

// ─── Screening ──────────────────────────────────────────────────────────────

async function handleAudio(from: string, caregiverId: string, mediaId: string): Promise<void> {
  const { id: recordingId, path, url: audioUrl } = await storeRecording(mediaId);
  const savedProfile = await loadChildProfile(caregiverId);
  if (!savedProfile && (await captureSpokenAge(from, caregiverId, audioUrl))) return;

  const { error } = await supabaseAdmin
    .from("recordings")
    .insert({ id: recordingId, caregiver_id: caregiverId, storage_path: path, source: "whatsapp" });
  if (error) throw new Error(`saving the recording failed: ${error.message}`);

  let classification: ClassificationResult;
  try {
    classification = await classifyCough(audioUrl);
  } catch (err) {
    // Never send a simulated result to a caregiver, only an honest notice.
    console.error("[screening] classifier unavailable", err);
    await audit({
      eventType: "classifier_unavailable",
      payload: { error: errorText(err) },
      recordingId,
      caregiverId
    });
    await sendText(from, SCREENING_UNAVAILABLE_BANGLA);
    await sendGuidanceAudio(from, await guidanceAudioUrl(SCREENING_UNAVAILABLE_BANGLA));
    return;
  }

  const profile = savedProfile ?? DEFAULT_CHILD;
  const decision = decideSeverityMultiModal({
    classification,
    profile,
    breathsPerMin: classification.breathsPerMin ?? null,
    cxr: null
  });
  const classificationId = await saveClassification(recordingId, classification);

  // The alert goes first, so no later failure can hold up an urgent case.
  if (decision.mustEscalate) {
    await escalate({ from, caregiverId, classificationId, classification, decision, audioUrl });
  }

  const banglaText = getGuidanceBangla(classification.class, decision);
  await sendText(from, `${formatTextCard(classification, decision)}\n\n${banglaText}`);
  const ttsUrl = await guidanceAudioUrl(banglaText);
  await sendGuidanceAudio(from, ttsUrl);

  // The passages are kept for the record only; they do not affect the reply.
  const chunks = await retrieveImci(classification.class, profile.ageMonths, 3).catch((err) => {
    console.error("[screening] IMCI lookup failed", err);
    return [];
  });
  const saved = await supabaseAdmin.from("guidance").insert({
    classification_id: classificationId,
    bangla_text: banglaText,
    audio_url: ttsUrl,
    retrieved_chunks: chunks.map((c) => ({ id: c.id, title: c.title })),
    recommended_action: decision.recommendedAction
  });
  if (saved.error) console.error("[screening] saving the guidance failed", saved.error);

  // Every signal that fed the decision, so any outcome can be reproduced in review.
  await audit({
    eventType: "classification_complete",
    payload: {
      class: classification.class,
      confidence: classification.confidence,
      breathsPerMin: classification.breathsPerMin ?? null,
      rrConfidence: classification.rrConfidence ?? null,
      profileAgeMonths: profile.ageMonths,
      profileAgeKnown: savedProfile !== null,
      profileFever: profile.fever ?? null,
      profileSymptomDays: profile.symptomDays ?? null,
      mustEscalate: decision.mustEscalate,
      severity: decision.severity,
      decisionReason: decision.reason,
      retrievedChunkIds: chunks.map((c) => c.id)
    },
    recordingId,
    classificationId,
    caregiverId
  });
}

async function storeRecording(mediaId: string): Promise<{ id: string; path: string; url: string }> {
  const { buffer, mimeType } = await downloadMedia(mediaId);
  const id = crypto.randomUUID();
  const path = `recordings/${id}.${mimeType?.includes("ogg") ? "ogg" : "mp3"}`;
  const bucket = supabaseAdmin.storage.from("recordings");
  const upload = await bucket.upload(path, buffer, { contentType: mimeType ?? "audio/ogg", upsert: false });
  if (upload.error) throw upload.error;
  const { data, error } = await bucket.createSignedUrl(path, 3600);
  if (error || !data) throw new Error(`signing the recording URL failed: ${error?.message ?? "no URL"}`);
  return { id, path, url: data.signedUrl };
}

// Logged, not thrown: a caregiver still gets the result if the record cannot be saved.
async function saveClassification(recordingId: string, c: ClassificationResult): Promise<string | undefined> {
  const { data, error } = await supabaseAdmin
    .from("classifications")
    .insert({
      recording_id: recordingId,
      predicted_class: c.class,
      confidence: c.confidence,
      class_probs: c.classProbs,
      heatmap_url: c.heatmapUrl,
      model_version: c.modelVersion,
      inference_ms: c.inferenceMs
    })
    .select("id")
    .single();
  if (error) console.error("[screening] saving the classification failed", error);
  return data?.id;
}

async function guidanceAudioUrl(text: string): Promise<string | null> {
  try {
    return (await synthesizeBanglaCached(text)).url || null;
  } catch (err) {
    console.warn("[tts] audio unavailable, text only", err);
    return null;
  }
}

// The text has already been sent, so a failure here must not trigger an error reply.
async function sendGuidanceAudio(to: string, url: string | null): Promise<void> {
  if (!url) return;
  await sendAudio(to, url).catch((err) => console.warn("[tts] sending audio failed, text only", err));
}

// ─── Escalation ─────────────────────────────────────────────────────────────

interface Escalation {
  from: string;
  caregiverId: string;
  classificationId?: string;
  classification: ClassificationResult;
  decision: SeverityDecision;
  audioUrl: string;
}

// Always leaves a record, whether or not a health worker could be found or reached.
// Never throws: the caregiver must still get their guidance.
async function escalate(e: Escalation): Promise<void> {
  const problems: string[] = [];
  try {
    const location = await loadLocation(e.caregiverId);
    const chw = await findNearestChw(location?.lat, location?.lon);
    if (!chw) problems.push("no health worker found");
    if (chw) {
      try {
        const to = stripWaPrefix(chw.whatsappNumber);
        await sendText(to, formatChwAlert(e, location ? chw.distanceKm : null));
        await sendAudio(to, e.audioUrl);
      } catch (err) {
        problems.push(`message to health worker failed: ${errorText(err)}`);
      }
    }
    const { error } = await supabaseAdmin.from("alerts").insert({
      classification_id: e.classificationId,
      caregiver_id: e.caregiverId,
      chw_id: chw?.id ?? null,
      caregiver_location: location ? `SRID=4326;POINT(${location.lon} ${location.lat})` : null,
      severity: e.decision.severity,
      status: problems.length > 0 ? "failed" : "pending"
    });
    if (error) problems.push(`saving the alert failed: ${error.message}`);
  } catch (err) {
    problems.push(errorText(err));
  }
  if (problems.length === 0) return;
  console.error("[escalation] incomplete", problems);
  await audit({
    eventType: "escalation_failed",
    payload: { problems, severity: e.decision.severity },
    classificationId: e.classificationId,
    caregiverId: e.caregiverId
  });
}

function formatChwAlert({ from, classification: c, decision }: Escalation, distanceKm: number | null): string {
  const fast = decision.reason === "tachypnea_override" ? " (FAST for age)" : "";
  return [
    `🚨 Baby Pulmo ALERT (${decision.severity.toUpperCase()})`,
    `Class: ${c.class} · ${(c.confidence * 100).toFixed(0)}% conf`,
    ...(c.breathsPerMin != null ? [`Breathing: ${c.breathsPerMin}/min${fast}`] : []),
    `Caregiver: ${from}`,
    `Recommended action: ${decision.recommendedAction}`,
    distanceKm === null ? "Distance: unknown (no location shared)" : `Distance: ${distanceKm} km`
  ].join("\n");
}

function formatTextCard(c: ClassificationResult, decision: SeverityDecision): string {
  const sev = decision.severity.toUpperCase();
  // Lead with the finding that decided it: "HIGH: normal" would mislead.
  if (decision.reason === "tachypnea_override") {
    return `📋 Baby Pulmo\n${sev}: fast breathing (${c.breathsPerMin}/min)`;
  }
  return `📋 Baby Pulmo\n${sev}: ${c.class} (${(c.confidence * 100).toFixed(0)}% confidence)`;
}

// CHW numbers in seed data carry the legacy "whatsapp:+" prefix; Meta expects bare digits.
function stripWaPrefix(n: string): string {
  return n.replace(/^whatsapp:/, "").replace(/^\+/, "");
}

// ─── Caregiver records ──────────────────────────────────────────────────────

async function upsertCaregiver(whatsappNumber: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("caregivers")
    .upsert({ whatsapp_number: whatsappNumber }, { onConflict: "whatsapp_number" })
    .select("id")
    .single();
  if (error || !data) throw new Error(`caregiver upsert failed: ${error?.message ?? "no row"}`);
  return data.id;
}

// Returns null when the child's age is not known yet.
async function loadChildProfile(caregiverId: string): Promise<ChildProfile | null> {
  const { data, error } = await supabaseAdmin
    .from("caregivers")
    .select("child_profile_json")
    .eq("id", caregiverId)
    .maybeSingle();
  if (error) console.error("[screening] loading the child profile failed", error);
  const profile = data?.child_profile_json as Partial<ChildProfile> | null | undefined;
  if (typeof profile?.ageMonths !== "number") return null;
  return {
    ageMonths: profile.ageMonths,
    sex: profile.sex ?? "O",
    symptomDays: profile.symptomDays,
    fever: profile.fever
  };
}

async function loadLocation(caregiverId: string): Promise<LatLon | null> {
  const { data, error } = await supabaseAdmin
    .from("caregivers")
    .select("latitude, longitude")
    .eq("id", caregiverId)
    .maybeSingle();
  if (error) console.error("[screening] loading the location failed", error);
  if (typeof data?.latitude !== "number" || typeof data?.longitude !== "number") return null;
  return { lat: data.latitude, lon: data.longitude };
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
