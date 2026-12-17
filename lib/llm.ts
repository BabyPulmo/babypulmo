// OpenRouter chat client (OpenAI-compatible API) for every LLM call in the
// project. Only the build-time, ingest and CHW-side carve-outs in
// ARCHITECTURE.md §3 may call this; the caregiver path never does.
//
// Uses free models by default. `models` is OpenRouter's fallback list: if the
// first model is rate-limited or down, the next one is tried.
// Override with OPENROUTER_MODEL (one id, or a comma-separated list).

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

// Free models are often rate-limited upstream (HTTP 429), so the list ends with
// OpenRouter's own router across whatever free models are currently available.
export const DEFAULT_FREE_MODELS = [
  "google/gemma-4-31b-it:free", // multilingual, good Bangla
  "openrouter/free",
  "nvidia/nemotron-3.5-lightning:free"
];

// Many free models are reasoning models: they spend tokens thinking before the
// answer, so reserve room for that on top of the caller's answer budget.
const REASONING_HEADROOM = 2000;
const RETRY_DELAYS_MS = [2000, 6000];

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export function llmConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

function models(): string[] {
  const raw = process.env.OPENROUTER_MODEL?.trim();
  return raw ? raw.split(",").map((m) => m.trim()).filter(Boolean) : DEFAULT_FREE_MODELS;
}

// Returns the assistant text. Retries rate limits and empty replies twice,
// then throws.
export async function chat(messages: ChatMessage[], opts: ChatOptions = {}): Promise<string> {
  let lastError: Error = new Error("no attempt made");
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt - 1]));
    try {
      return await chatOnce(messages, opts);
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      if (!/OpenRouter (429|5\d\d)|empty reply/.test(lastError.message)) throw lastError;
    }
  }
  throw lastError;
}

async function chatOnce(messages: ChatMessage[], opts: ChatOptions): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // Optional attribution headers recognised by OpenRouter.
      "HTTP-Referer": "https://babypulmo.com",
      "X-Title": "Baby Pulmo"
    },
    body: JSON.stringify({
      models: models(),
      messages,
      temperature: opts.temperature ?? 0.2,
      max_tokens: (opts.maxTokens ?? 800) + REASONING_HEADROOM,
      // Keep thinking short and out of the reply; ignored by non-reasoning models.
      reasoning: { effort: "low", exclude: true }
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 90_000)
  });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${(await res.text()).slice(0, 300)}`);

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error(`OpenRouter returned an empty reply (model ${data.model ?? "unknown"})`);
  return text;
}
