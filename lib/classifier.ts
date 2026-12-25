import type { ClassificationResult, CoughClass } from "./types";

const ENDPOINT = process.env.CLASSIFIER_ENDPOINT;
const API_KEY = process.env.CLASSIFIER_API_KEY;

const CLASSES: CoughClass[] = [
  "pneumonia",
  "bronchiolitis",
  "asthma",
  "croup",
  "pertussis",
  "normal",
  "insufficient_quality"
];

// The trained Wav2Vec2 model emits the 6-class training label space
// (colab/train_wav2vec2.py): healthy, common_cold, bronchiolitis, pneumonia,
// asthma, croup. The runtime CoughClass (lib/types.ts) predates that and uses
// normal/pertussis. Map model labels → runtime classes here so the deployed
// model is plug-and-play without renaming the runtime everywhere. Both "healthy"
// and "common_cold" are non-dangerous → "normal" (severity low/observe). Labels
// already in the runtime space pass through unchanged.
const MODEL_LABEL_MAP: Record<string, CoughClass> = {
  healthy: "normal",
  common_cold: "normal",
  bronchiolitis: "bronchiolitis",
  pneumonia: "pneumonia",
  asthma: "asthma",
  croup: "croup"
};

// Throws on an unknown label. Treating it as "insufficient_quality" would turn a
// mismatch between model and app into a reassuring low-severity result.
export function toRuntimeClass(label: unknown): CoughClass {
  if (typeof label === "string") {
    if (Object.hasOwn(MODEL_LABEL_MAP, label)) return MODEL_LABEL_MAP[label];
    if (CLASSES.includes(label as CoughClass)) return label as CoughClass;
  }
  throw new Error(`Classifier returned an unknown class: ${JSON.stringify(label)}`);
}

function remapProbs(probs: Record<string, number> | undefined): Record<CoughClass, number> {
  const out = {} as Record<CoughClass, number>;
  for (const c of CLASSES) out[c] = 0;
  if (probs) for (const [k, v] of Object.entries(probs)) out[toRuntimeClass(k)] += Number(v) || 0;
  return out;
}

export async function classifyCough(audioUrl: string): Promise<ClassificationResult> {
  // No silent mock: when no model is deployed the WhatsApp flow sends the honest
  // "screening unavailable" notice instead.
  if (!ENDPOINT) throw new Error("No classifier deployed (CLASSIFIER_ENDPOINT is not set)");

  const start = Date.now();
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {})
    },
    body: JSON.stringify({ audio_url: audioUrl })
  });
  if (!res.ok) throw new Error(`Classifier ${res.status}: ${await res.text()}`);
  const data = await res.json();

  const confidence = data.confidence;
  if (typeof confidence !== "number" || !(confidence >= 0 && confidence <= 1)) {
    throw new Error("Classifier returned no valid confidence");
  }

  return {
    class: toRuntimeClass(data.class),
    confidence,
    classProbs: remapProbs(data.class_probs),
    heatmapUrl: data.heatmap_url,
    modelVersion: data.model_version ?? "wav2vec2-fused-pediatric-v1",
    inferenceMs: Date.now() - start,
    breathsPerMin:
      typeof data.breaths_per_min === "number" ? data.breaths_per_min : null,
    rrConfidence: data.rr_confidence
  };
}
