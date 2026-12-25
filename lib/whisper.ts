// Whisper Bangla ASR client — calls the Modal endpoint deployed via
// colab/deploy_whisper_modal.py to transcribe caregiver onboarding voice
// replies with the child's age.
//
// Voice-only onboarding makes Baby Pulmo inclusive for caregivers who can
// read but are not comfortable typing Bangla, or who can only speak.

const WHISPER_ENDPOINT = process.env.WHISPER_ENDPOINT;
const WHISPER_API_KEY = process.env.WHISPER_API_KEY;

export interface TranscriptResult {
  text: string;
  language: string;
  segments?: Array<{ start: number; end: number; text: string }>;
}

export async function transcribeBangla(audioUrl: string): Promise<TranscriptResult> {
  if (!WHISPER_ENDPOINT) {
    return {
      text: "",
      language: "bn"
    };
  }
  const res = await fetch(WHISPER_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(WHISPER_API_KEY ? { Authorization: `Bearer ${WHISPER_API_KEY}` } : {})
    },
    body: JSON.stringify({ audio_url: audioUrl, language: "bn" })
  });
  if (!res.ok) throw new Error(`Whisper ${res.status}: ${await res.text()}`);
  return (await res.json()) as TranscriptResult;
}

// Reads a child's age in months from a typed or transcribed reply, such as "8 months",
// "৮ মাস", "দেড় বছর" or "1 bochor 6 mas". Returns null unless a number comes with a unit:
// a bare "8" could be months or years, and guessing wrong changes the breathing limits.
const NUMBER_WORDS: Record<string, number> = {
  ek: 1, এক: 1, one: 1, দেড়: 1.5, der: 1.5, dui: 2, doi: 2, doy: 2, দুই: 2, two: 2, আড়াই: 2.5, arai: 2.5,
  tin: 3, তিন: 3, three: 3, char: 4, চার: 4, four: 4, panch: 5, paach: 5, পাঁচ: 5, five: 5,
  choy: 6, choi: 6, ছয়: 6, six: 6, sat: 7, shat: 7, সাত: 7, seven: 7, at: 8, aat: 8, আট: 8, eight: 8,
  noy: 9, নয়: 9, nine: 9, dosh: 10, দশ: 10, ten: 10, egaro: 11, এগারো: 11, এগার: 11, eleven: 11,
  baro: 12, বারো: 12, বার: 12, twelve: 12
};
const NUMBERS = new Map(Object.entries(NUMBER_WORDS).map(([word, n]) => [word.normalize("NFC"), n]));

const UNITS: [RegExp, number][] = [
  [/^(মাস|months?$|mos?$|mas$|maser$|mash$|masher$)/, 1],
  [/^(বছর|বৎসর|years?$|yrs?$|bochor|bosor|bochhor)/, 12],
  [/^(সপ্তাহ|weeks?$|soptaho?$)/, 7 / 30.4],
  [/^(দিন|days?$|din$|diner$)/, 1 / 30.4]
];
const AGE_WORD = /boyosh?|\bage\b|\bold\b/;
const DURATION_WORD = /ধরে|যাবত|\bdhore\b|\bfor\b|\bsince\b/;
const MAX_AGE_MONTHS = 18 * 12;

export function parseAgeMonths(text: string): number | null {
  const clean = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
  const saysAge = AGE_WORD.test(clean) || clean.includes("বয়স".normalize("NFC"));
  // "Coughing for 2 months" is not an age.
  if (DURATION_WORD.test(clean) && !saysAge) return null;

  const tokens = clean.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
  let months = 0;
  let found = false;
  for (let i = 0; i + 1 < tokens.length; i++) {
    const n = /^\d/.test(tokens[i]) ? Number(tokens[i]) : NUMBERS.get(tokens[i]);
    const unit = UNITS.find(([pattern]) => pattern.test(tokens[i + 1]))?.[1];
    if (n === undefined || unit === undefined) continue;
    // Days and weeks usually describe the illness, so they need a word for age.
    if (unit < 1 && !saysAge) continue;
    months += n * unit;
    found = true;
  }
  return found && months <= MAX_AGE_MONTHS ? Math.floor(months) : null;
}
