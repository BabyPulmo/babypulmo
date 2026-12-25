// CHW Investigation Dashboard — /chw/investigate
// ──────────────────────────────────────────────────────────────────────────
// Natural-language investigation of the escalation queue, powered by the
// LangGraph agent in agents/chw-investigate/graph.ts. CHWs ask questions
// like "show me Bogura pneumonia cases last week with confidence < 0.6";
// the agent decomposes → SQL → IMCI RAG → Bangla summary.
//
// Prototype: the agent answers from one canned row and never touches the database.
// Caregiver runtime path remains deterministic + LLM-free.

"use client";

import { useState } from "react";

interface InvestigationResult {
  question: string;
  plannedSql?: string;
  sqlResult?: Array<Record<string, unknown>>;
  imciContext?: string;
  summary?: string;
}

export default function InvestigatePage() {
  const [question, setQuestion] = useState(
    "Show me Bogura pneumonia cases last week with confidence < 0.6"
  );
  const [result, setResult] = useState<InvestigationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runInvestigation() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/chw/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question })
      });
      if (!res.ok) throw new Error(res.status === 429 ? "Too many questions. Please wait a few minutes." : "The investigation failed. Please try again later.");
      const data = (await res.json()) as InvestigationResult;
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">CHW Investigation</h1>
      <p className="mt-2 text-sm text-zinc-600">
        A prototype for asking questions about screening cases and getting a Bangla summary. It
        cannot message caregivers, change a severity, or trigger an alert.
      </p>
      <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Sample data only. Every question is answered from the same example case, not from real
        records. Your question is sent to an outside AI service, so do not enter patient details.
      </p>

      <div className="mt-6 space-y-3">
        <label htmlFor="q" className="block text-sm font-medium">Question</label>
        <textarea
          id="q"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={3}
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        <button
          onClick={runInvestigation}
          disabled={loading || question.trim().length === 0}
          className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? "Investigating…" : "Investigate"}
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {result && (
        <section className="mt-8 space-y-6">
          {result.summary && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4">
              <h2 className="text-sm font-semibold text-emerald-900">Summary (Bangla)</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm">{result.summary}</p>
            </div>
          )}
          {result.imciContext && (
            <div className="rounded-md border p-4">
              <h2 className="text-sm font-semibold">IMCI context</h2>
              <p className="mt-1 text-sm text-zinc-700">{result.imciContext}</p>
            </div>
          )}
          {result.plannedSql && (
            <details className="rounded-md border p-4">
              <summary className="cursor-pointer text-sm font-semibold">Example SQL (not run)</summary>
              <pre className="mt-2 overflow-x-auto rounded bg-zinc-900 p-3 text-xs text-zinc-100">
                {result.plannedSql.trim()}
              </pre>
            </details>
          )}
          {result.sqlResult && result.sqlResult.length > 0 && (
            <details className="rounded-md border p-4" open>
              <summary className="cursor-pointer text-sm font-semibold">
                Sample case ({result.sqlResult.length})
              </summary>
              <div className="overflow-x-auto"><table className="mt-3 w-full table-auto text-xs">
                <thead className="bg-zinc-100 text-left">
                  <tr>
                    {Object.keys(result.sqlResult[0]).map((k) => (
                      <th key={k} className="px-2 py-1 font-medium">{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.sqlResult.map((row, i) => (
                    <tr key={i} className="border-t">
                      {Object.values(row).map((v, j) => (
                        <td key={j} className="px-2 py-1 align-top">
                          {typeof v === "object" ? JSON.stringify(v) : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </details>
          )}
        </section>
      )}

      <footer className="mt-12 border-t pt-6 text-xs text-zinc-500">
        AI is used here only to help health workers. Guidance for caregivers comes from fixed rules
        and pre-written scripts. See the <a href="/docs#architecture" className="underline">architecture</a>.
      </footer>
    </div>
  );
}
