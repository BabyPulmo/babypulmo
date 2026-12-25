import { ImpactStat } from "@/components/ImpactStat";
import { CtaBanner } from "@/components/CtaBanner";

const AIMS = [
  { icon: "◷", title: "Earlier recognition", body: "Help caregivers notice danger signs sooner." },
  { icon: "♪", title: "Clear next steps", body: "Give simple Bangla guidance a clinician has approved." },
  { icon: "↗", title: "Faster referral", body: "Pass severe cases to the nearest health worker." }
];

export default function ImpactPage() {
  return (
    <div className="space-y-16 pb-16">
      <section className="bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <h1 className="text-center text-3xl font-bold tracking-tight text-pulmo-deep">
            THE PROBLEM WE WANT TO HELP SOLVE
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-slate-600">
            Pneumonia is treatable, but many children do not get care in time.
          </p>

          <div className="mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-2">
            <ImpactStat
              number="740,180"
              label="children under 5 died of pneumonia worldwide in 2019 (WHO)."
              accent="blue"
            />
            <ImpactStat
              number="14%"
              label="of all deaths of children under 5 were caused by pneumonia (WHO)."
              accent="blue"
            />
          </div>
          <p className="mt-4 text-center text-xs text-slate-600">
            Source:{" "}
            <a className="underline" href="https://www.who.int/en/news-room/fact-sheets/detail/pneumonia">
              WHO, Pneumonia in children
            </a>
          </p>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-2xl font-bold text-pulmo-deep">What we aim to do</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            These are goals. Baby Pulmo has not been used with patients, so we have no impact
            results to report yet.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {AIMS.map((o) => (
              <div key={o.title} className="rounded-2xl border border-slate-100 bg-white p-5 text-center shadow-sm">
                <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-pulmo-blue/10 text-pulmo-blue">
                  {o.icon}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-pulmo-deep">{o.title}</h3>
                <p className="mt-1 text-xs text-slate-600">{o.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6">
        <CtaBanner />
      </section>
    </div>
  );
}
