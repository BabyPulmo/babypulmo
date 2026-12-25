// Safety tests for the deterministic severity decision. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { CoughClass } from "../lib/types";

// The rules and scripts load from env at import time, so set them before importing.
process.env.SEVERITY_RULES_JSON = readFileSync("clinical/severity-rules.json", "utf8");
process.env.STOCK_BANGLA_JSON = readFileSync("clinical/stock-bangla.json", "utf8");
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??= "test";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "test";
const load = async () => ({
  ...(await import("../lib/claude")),
  ...(await import("../lib/tts"))
});

const CLASSES: CoughClass[] = [
  "pneumonia", "bronchiolitis", "asthma", "croup", "pertussis", "normal", "insufficient_quality"
];
const input = (cls: CoughClass, confidence: number, breathsPerMin: number | null, ageMonths = 12) => ({
  classification: {
    class: cls, confidence, classProbs: {} as Record<CoughClass, number>, modelVersion: "test", inferenceMs: 0
  },
  profile: { ageMonths, sex: "M" as const },
  breathsPerMin,
  cxr: null
});

test("fast breathing escalates for every class at any confidence", async () => {
  const { decideSeverityMultiModal } = await load();
  for (const cls of CLASSES) {
    for (const confidence of [0, 0.29, 0.3, 0.7, 1]) {
      const d = decideSeverityMultiModal(input(cls, confidence, 58));
      const label = `${cls} @ ${confidence}`;
      assert.equal(d.mustEscalate, true, label);
      assert.equal(d.recommendedAction, "see_chw_now", label);
      assert.equal(d.reason, "tachypnea_override", label);
      const audioAgrees = ["pneumonia", "bronchiolitis", "croup"].includes(cls) && confidence >= 0.3;
      assert.equal(d.severity, audioAgrees ? "critical" : "high", label);
    }
  }
});

test("a fast-breathing child never gets the 'nothing serious' or generic script", async () => {
  const { decideSeverityMultiModal, getGuidanceBangla, getStockBangla, FAST_BREATHING_BANGLA, GENERIC_BANGLA } =
    await load();
  for (const cls of CLASSES) {
    const text = getGuidanceBangla(cls, decideSeverityMultiModal(input(cls, 0.7, 58)));
    assert.notEqual(text, getStockBangla("normal", "low"), cls);
    assert.notEqual(text, GENERIC_BANGLA, cls);
  }
  const normal = decideSeverityMultiModal(input("normal", 0.7, 58));
  assert.equal(getGuidanceBangla("normal", normal), FAST_BREATHING_BANGLA);
});

test("uses the WHO threshold for each age band", async () => {
  const { decideSeverityMultiModal } = await load();
  for (const [age, limit] of [[1, 60], [2, 50], [11, 50], [12, 40], [59, 40]]) {
    assert.equal(decideSeverityMultiModal(input("normal", 0.7, limit, age)).mustEscalate, true, `${age} mo at ${limit}`);
    assert.equal(decideSeverityMultiModal(input("normal", 0.7, limit - 1, age)).mustEscalate, false, `${age} mo below ${limit}`);
  }
});

test("without fast breathing the class rules are unchanged", async () => {
  const { decideSeverityMultiModal } = await load();
  for (const rr of [null, 30]) {
    assert.equal(decideSeverityMultiModal(input("normal", 0.7, rr)).severity, "low");
    assert.equal(decideSeverityMultiModal(input("asthma", 0.7, rr)).severity, "moderate");
    const p = decideSeverityMultiModal(input("pneumonia", 0.7, rr));
    assert.deepEqual([p.severity, p.reason, p.mustEscalate], ["critical", "audio_class", true]);
  }
});

test("low confidence never cancels a critical alert, but still holds back less urgent ones", async () => {
  const { decideSeverityMultiModal } = await load();
  for (const confidence of [0, 0.49, 0.5]) {
    assert.equal(decideSeverityMultiModal(input("pneumonia", confidence, null)).mustEscalate, true, `pneumonia @ ${confidence}`);
  }
  assert.equal(decideSeverityMultiModal(input("croup", 0.49, null)).mustEscalate, false);
  assert.equal(decideSeverityMultiModal(input("croup", 0.5, null)).mustEscalate, true);
});

test("a positive chest X-ray still takes precedence", async () => {
  const { decideSeverityMultiModal } = await load();
  const d = decideSeverityMultiModal({
    ...input("normal", 0.9, 58),
    cxr: { pneumoniaProb: 0.7, consolidationProb: 0.1, noFindingProb: 0.1 }
  });
  assert.deepEqual([d.severity, d.reason], ["critical", "cxr_override"]);
});
