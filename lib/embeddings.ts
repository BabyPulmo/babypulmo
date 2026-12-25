// The one place that turns text into vectors. Stored passages and search queries must
// use the same model, or their vectors cannot be compared.
const MODEL = "text-embedding-3-large";
const DIMENSIONS = 3072;

// Without an OpenAI key this returns a zero vector so demos and dry runs still work.
export async function embed(text: string): Promise<number[]> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return new Array(DIMENSIONS).fill(0);
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ input: text, model: MODEL })
  });
  if (!res.ok) throw new Error(`OpenAI embeddings ${res.status}`);
  const data = await res.json();
  return data.data[0].embedding;
}
