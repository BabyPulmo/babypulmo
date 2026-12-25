// Checks in the browser whether a recording contains a cough, using Google's YAMNet
// (public/models/README.md). It recognises the sound only and says nothing about illness.
import type { GraphModel } from "@tensorflow/tfjs-converter";
import type { Tensor } from "@tensorflow/tfjs-core";

export const SAMPLE_RATE = 16_000;
const COUGH_CLASS = 42; // "Cough" in yamnet_class_map.csv
const NUM_CLASSES = 521;
const FRAME_HOP_SEC = 0.48; // YAMNet scores a 0.96 s window every 0.48 s
// Measured on 200 ESC-50 clips: 35 of 40 cough clips found, 8 of 160 other clips
// wrongly accepted (mostly sneezes and laughter). Those clips are not mainly children.
export const COUGH_THRESHOLD = 0.3;

export interface CoughCheck {
  heard: boolean;
  // Start times, in seconds, of separate stretches with coughing. This is not a count of
  // coughs: several coughs close together fall in one stretch.
  startsSec: number[];
}

export function summarizeCoughScores(scores: number[]): CoughCheck {
  const startsSec: number[] = [];
  scores.forEach((s, i) => {
    const previous = i > 0 ? scores[i - 1] : 0;
    if (s >= COUGH_THRESHOLD && previous < COUGH_THRESHOLD) startsSec.push(i * FRAME_HOP_SEC);
  });
  return { heard: startsSec.length > 0, startsSec };
}

let modelPromise: Promise<GraphModel> | null = null;

export function loadCoughModel(): Promise<GraphModel> {
  modelPromise ??= (async () => {
    const [tf, { loadGraphModel }, { setWasmPaths }] = await Promise.all([
      import("@tensorflow/tfjs-core"),
      import("@tensorflow/tfjs-converter"),
      import("@tensorflow/tfjs-backend-wasm")
    ]);
    setWasmPaths("/models/tfjs-wasm/");
    if (!(await tf.setBackend("wasm"))) throw new Error("WebAssembly is not available");
    return loadGraphModel("/models/yamnet/model.json");
  })().catch((e) => {
    modelPromise = null; // let the next recording try again
    throw e;
  });
  return modelPromise;
}

// Returns the cough score for each window of a 16 kHz mono recording.
export async function scoreCough(model: GraphModel, samples: Float32Array): Promise<number[]> {
  const { tensor1d } = await import("@tensorflow/tfjs-core");
  const input = tensor1d(samples);
  const out = model.predict(input) as Tensor | Tensor[];
  const outputs = Array.isArray(out) ? out : [out];
  try {
    const scores = outputs.find((t) => t.shape[t.shape.length - 1] === NUM_CLASSES);
    if (!scores) throw new Error("unexpected model output");
    return ((await scores.array()) as number[][]).map((row) => row[COUGH_CLASS]);
  } finally {
    input.dispose();
    outputs.forEach((t) => t.dispose());
  }
}

export async function detectCough(recording: Blob): Promise<CoughCheck> {
  const model = await loadCoughModel();
  // Decoding through a 16 kHz context also resamples to the rate YAMNet needs.
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const audio = await ctx.decodeAudioData(await recording.arrayBuffer());
  const mono = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const channel = audio.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / audio.numberOfChannels;
  }
  return summarizeCoughScores(await scoreCough(model, mono));
}
