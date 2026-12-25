import { embed, embeddingsConfigured } from "./embeddings";
import { supabaseAdmin } from "./supabase";

// Search by meaning over the sample guidance passages (supabase/seed_imci.sql).
// For health workers and partner systems only. It never takes part in a severity decision.
export const GUIDANCE_NOTICE =
  "Prototype. Sample passages, paraphrased from public WHO, DGHS and UNICEF material and not reviewed by a clinician. Not for treating a patient.";

export const MAX_QUESTION_LENGTH = 500;

// In a 16-question check, unrelated questions scored 0.16 or less and the weakest useful
// match (in Bangla) scored 0.22.
const MIN_SIMILARITY = 0.2;

export interface GuidancePassage {
  source: string;
  title: string;
  ageRange: string;
  body: string;
  similarity: number;
}

export async function searchGuidance(question: string, ageMonths: number, topK = 3): Promise<GuidancePassage[]> {
  if (!embeddingsConfigured()) throw new Error("guidance search needs an embeddings key");
  const { data, error } = await supabaseAdmin.rpc("match_imci_chunks", {
    query_embedding: await embed(question),
    match_count: topK,
    age_filter: ageMonths < 2 ? "0-2m" : ageMonths < 60 ? "2m-5y" : "5y+"
  });
  if (error) throw new Error(`guidance search: ${error.message}`);
  return ((data ?? []) as Array<Record<string, any>>)
    .filter((p) => p.similarity !== null && p.similarity >= MIN_SIMILARITY)
    .map((p) => ({
      source: p.source,
      title: p.title,
      ageRange: p.age_range,
      body: p.body,
      similarity: Math.round(p.similarity * 100) / 100
    }));
}

export async function listGuidance(): Promise<Array<Pick<GuidancePassage, "source" | "title" | "ageRange">>> {
  const { data, error } = await supabaseAdmin.from("imci_chunks").select("source, title, age_range").order("title");
  if (error) throw new Error(`guidance list: ${error.message}`);
  return data.map((p) => ({ source: p.source, title: p.title, ageRange: p.age_range }));
}
