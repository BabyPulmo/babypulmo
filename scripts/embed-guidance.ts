// Fills in the missing embeddings of the guidance passages in Supabase, so search by
// meaning works. Safe to run again: passages that already have one are skipped.
//   pnpm run embed:guidance
import { embed, embeddingsConfigured } from "../lib/embeddings";
import { supabaseAdmin } from "../lib/supabase";

async function main() {
  if (!embeddingsConfigured()) throw new Error("Set OPENAI_API_KEY or OPENROUTER_API_KEY first.");
  const { data, error } = await supabaseAdmin.from("imci_chunks").select("id, title, body, context").is("embedding", null);
  if (error) throw new Error(error.message);
  for (const p of data) {
    const embedding = await embed([p.context, p.title, p.body].filter(Boolean).join("\n"));
    const { error: failed } = await supabaseAdmin.from("imci_chunks").update({ embedding }).eq("id", p.id);
    if (failed) throw new Error(`${p.title}: ${failed.message}`);
    console.log(`embedded: ${p.title}`);
  }
  console.log(`${data.length} passages embedded`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
