import Link from "next/link";
import { StatTile } from "@/components/StatTile";
import { ProcessSteps } from "@/components/ProcessSteps";
import { CtaBanner } from "@/components/CtaBanner";

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-pulmo-blue">
              AI for Pediatric Health · HealthTech
            </p>
            <h1 className="mt-3 text-5xl font-bold leading-tight text-pulmo-deep">Baby Pulmo</h1>
            <p className="mt-6 text-lg text-slate-700">
              Cough screening for children in rural Bangladesh
            </p>
            <p className="mt-2 text-base text-slate-600">
              A prototype meant to help caregivers spot when a coughing child needs a health worker.
              <br />
              It is not a medical device and is not yet available to caregivers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/demo"
                className="inline-flex items-center gap-2 rounded-lg bg-pulmo-blue px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-pulmo-medium"
              >
                ● Try the demo
              </Link>
              <Link
                href="/docs#current-status"
                className="inline-flex items-center gap-2 rounded-lg bg-pulmo-green px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
              >
                See what works today
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-pulmo-deep shadow-sm transition hover:border-pulmo-blue hover:text-pulmo-blue"
              >
                Learn How It Works →
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 md:grid-cols-4">
              <StatTile icon="✓" label="WHO IMCI" sub="Fast-breathing thresholds" />
              <StatTile icon="◎" label="Bangladesh" sub="Built for rural families" />
              <StatTile icon="♪" label="Bangla guidance" sub="Text now, audio planned" />
              <StatTile icon="✿" label="Fixed rules" sub="No AI-written advice" />
            </div>
          </div>
          <div className="self-center rounded-3xl border border-slate-100 bg-pulmo-surface p-8 shadow-sm">
            <h2 className="text-lg font-semibold text-pulmo-deep">Where the prototype stands</h2>
            <h3 className="mt-6 text-sm font-semibold text-pulmo-green">Working now</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>AI that checks a recording contains a cough, in your browser</li>
              <li>Urgency decided by fixed rules based on WHO guidance</li>
              <li>Draft Bangla guidance as text</li>
              <li>Demo alerts on the health worker dashboard</li>
            </ul>
            <h3 className="mt-6 text-sm font-semibold text-pulmo-deep">Not ready yet</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li>A model that recognises illness from a cough</li>
              <li>WhatsApp screening</li>
              <li>Bangla audio</li>
              <li>Clinician review of the guidance</li>
            </ul>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-pulmo-surface">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <h2 className="text-center text-3xl font-bold tracking-tight text-pulmo-deep">HOW IT WORKS</h2>
          <div className="mx-auto mt-2 h-1 w-12 rounded-full bg-pulmo-blue" />
          <ProcessSteps />
        </div>
      </section>

      {/* Trust + CTA bar */}
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <CtaBanner />
        </div>
      </section>
    </>
  );
}
