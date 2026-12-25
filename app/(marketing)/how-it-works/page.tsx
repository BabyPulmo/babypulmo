import { ProcessSteps } from "@/components/ProcessSteps";
import { CtaBanner } from "@/components/CtaBanner";

const ARCHITECTURE_CHIPS = [
  { label: "User Interaction", sub: "(web demo; WhatsApp planned)" },
  { label: "Audio Processing", sub: "(cough detection)" },
  { label: "AI Intelligence", sub: "(Wav2Vec2, planned)" },
  { label: "Knowledge Retrieval", sub: "(WHO IMCI passages)" },
  { label: "Decision Layer", sub: "(rules-gated)" },
  { label: "Referral", sub: "(nearest health worker)" },
  { label: "Data Infrastructure", sub: "(Supabase)" },
  { label: "Deployment", sub: "(Docker on a VPS)" }
];

export default function HowItWorks() {
  return (
    <div className="space-y-16 pb-16">
      {/* Steps */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <h1 className="text-center text-3xl font-bold tracking-tight text-pulmo-deep">HOW IT WORKS</h1>
          <div className="mx-auto mt-2 h-1 w-12 rounded-full bg-pulmo-blue" />

          <ProcessSteps />
        </div>
      </section>

      {/* AI Architecture chip strip */}
      <section className="bg-pulmo-surface">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <h2 className="text-center text-xl font-semibold text-pulmo-blue">ARCHITECTURE OVERVIEW</h2>
          <p className="mt-1 text-center text-sm text-slate-600">
            The eight parts of the system and what each one uses.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
            {ARCHITECTURE_CHIPS.map((chip, i) => (
              <div key={chip.label} className="rounded-xl border border-slate-100 bg-white p-3 text-center shadow-sm">
                <span className="text-[10px] text-pulmo-blue">{`0${i + 1}`}</span>
                <p className="mt-1 text-xs font-semibold text-pulmo-deep">{chip.label}</p>
                <p className="text-[10px] text-slate-600">{chip.sub}</p>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* CTA banner */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-6">
          <CtaBanner />
        </div>
      </section>

      <p className="mx-auto max-w-3xl px-6 text-center text-xs text-slate-600">
        Clinical decisions are deterministic per{" "}
        <code className="font-mono">lib/claude.ts::decideSeverityMultiModal</code>. No runtime LLM in the
        caregiver path — see <code className="font-mono">ARCHITECTURE.md §3</code>.
      </p>
    </div>
  );
}
