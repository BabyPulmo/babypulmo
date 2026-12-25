// WHO IMCI-based check for a child with a cough: age, counted breaths and danger signs.
// Fixed rules, no AI model. Where this differs from IMCI it is stricter, because
// the answers come from a caregiver and not a trained health worker:
//   - chest indrawing is sent to hospital (IMCI treats it as pneumonia, without referral)
//   - any warning sign, including fast breathing, in a baby under 2 months is urgent, and a
//     baby that young with a cough is never told to stay home
//   - without a usable breath count, the answer is never "care at home"
// Not yet reviewed by a clinician.
import { meetsTachypneaCriteria } from "./respiratory-rate";
import type { RecommendedAction, Severity } from "./types";

export const DANGER_SIGNS = [
  { id: "not_feeding", label: "Cannot drink or breastfeed" },
  { id: "vomits_everything", label: "Vomits everything" },
  { id: "convulsions", label: "Has had fits during this illness" },
  { id: "lethargic", label: "Very sleepy or hard to wake" },
  { id: "chest_indrawing", label: "Lower chest pulls in when breathing in" },
  { id: "stridor", label: "Harsh noise when breathing in while calm" }
] as const;

export const YOUNG_INFANT_SIGN = {
  id: "abnormal_temperature",
  label: "Feels hot, or unusually cold"
} as const;

export type DangerSignId = (typeof DANGER_SIGNS)[number]["id"] | typeof YOUNG_INFANT_SIGN.id;

export const MAX_AGE_MONTHS = 59;
// A count outside this range is far more likely a counting mistake than a real rate.
export const MIN_BREATHS = 15;
export const MAX_BREATHS = 150;

export function signsForAge(ageMonths: number): readonly { id: DangerSignId; label: string }[] {
  return ageMonths < 2 ? [...DANGER_SIGNS, YOUNG_INFANT_SIGN] : DANGER_SIGNS;
}

export function fastBreathingThreshold(ageMonths: number): number {
  return ageMonths < 2 ? 60 : ageMonths < 12 ? 50 : 40;
}

export function isPlausibleBreathCount(n: number): boolean {
  return Number.isInteger(n) && n >= MIN_BREATHS && n <= MAX_BREATHS;
}

export interface ImciCheckInput {
  ageMonths: number;
  breathsPerMin: number | null; // counted over a full minute; null = not counted
  dangerSigns: DangerSignId[];
}

export type ImciReason =
  | "danger_sign"
  | "fast_breathing_young_infant"
  | "fast_breathing"
  | "young_infant_cough"
  | "breathing_not_counted"
  | "no_warning_signs";

export interface ImciDecision {
  level: "hospital_now" | "health_worker_today" | "home_care";
  severity: Severity;
  recommendedAction: RecommendedAction;
  mustEscalate: boolean;
  reason: ImciReason;
}

const hospital = (reason: ImciReason): ImciDecision => ({
  level: "hospital_now", severity: "critical", recommendedAction: "see_chw_now", mustEscalate: true, reason
});
const today = (severity: "high" | "moderate", reason: ImciReason): ImciDecision => ({
  level: "health_worker_today", severity, recommendedAction: "see_chw_now", mustEscalate: true, reason
});

export function decideImciCheck({ ageMonths, breathsPerMin, dangerSigns }: ImciCheckInput): ImciDecision {
  if (!Number.isInteger(ageMonths) || ageMonths < 0 || ageMonths > MAX_AGE_MONTHS) {
    throw new RangeError(`age must be 0-${MAX_AGE_MONTHS} months`);
  }
  if (dangerSigns.length > 0) return hospital("danger_sign");

  const counted = breathsPerMin !== null && isPlausibleBreathCount(breathsPerMin);
  if (counted && meetsTachypneaCriteria(breathsPerMin, ageMonths)) {
    return ageMonths < 2 ? hospital("fast_breathing_young_infant") : today("high", "fast_breathing");
  }
  if (ageMonths < 2) return today("moderate", "young_infant_cough");
  if (!counted) return today("moderate", "breathing_not_counted");
  return {
    level: "home_care", severity: "low", recommendedAction: "observe_24h", mustEscalate: false,
    reason: "no_warning_signs"
  };
}
