// The one place that turns text into vectors. Stored passages and search queries must
// use the same model, or their vectors cannot be compared.
const MODEL = "text-embedding-3-large";
const DIMENSIONS = 3072;

// Both serve the same model, so their vectors are interchangeable.
function providers() {
  return [
    { name: "OpenAI", url: "https://api.openai.com/v1/embeddings", key: process.env.OPENAI_API_KEY, model: MODEL },
    { name: "OpenRouter", url: "https://openrouter.ai/api/v1/embeddings", key: process.env.OPENROUTER_API_KEY, model: `openai/${MODEL}` }
  ].filter((p) => p.key);
}

export function embeddingsConfigured(): boolean {
  return providers().length > 0;
}

// Tries each provider in turn. Without any key this returns a zero vector so demos and
// dry runs still work.
export async function embed(text: string): Promise<number[]> {
  const available = providers();
  if (available.length === 0) return new Array(DIMENSIONS).fill(0);
  const errors: string[] = [];
  for (const { name, url, key, model } of available) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ input: text, model }),
        signal: AbortSignal.timeout(10_000)
      });
      if (!res.ok) throw new Error(String(res.status));
      const vector = (await res.json())?.data?.[0]?.embedding;
      if (!Array.isArray(vector) || vector.length !== DIMENSIONS) throw new Error("unexpected reply");
      return vector;
    } catch (e) {
      errors.push(`${name} embeddings ${e instanceof Error ? e.message : e}`);
    }
  }
  throw new Error(errors.join("; "));
}
