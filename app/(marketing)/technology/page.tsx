import Link from "next/link";
import { TechSourceCard } from "@/components/TechSourceCard";

export default function TechnologyPage() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <h1 className="text-center text-3xl font-bold tracking-tight text-pulmo-blue">TECHNOLOGY</h1>
        <div className="mx-auto mt-2 h-1 w-12 rounded-full bg-pulmo-blue" />

        <h2 className="mt-12 text-xl font-semibold text-pulmo-deep">In use today</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <TechSourceCard icon="≋" title="Breathing-rate counter" sub="Runs in your browser, on your own recording" />
          <TechSourceCard icon="◆" title="Fixed decision rules" sub="Each result shows which rule decided it" />
          <TechSourceCard icon="✚" title="WHO IMCI" sub="Fast-breathing thresholds and sample guidance passages" />
        </div>

        <h2 className="mt-12 text-xl font-semibold text-pulmo-deep">Planned cough model</h2>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          No trained model has been released. Public recordings are useful for early training, but
          they have too little clinician-labelled illness data for children under 5. A reliable
          model needs new recordings labelled by clinicians.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <TechSourceCard icon="◫" title="Coswara" sub="COVID-19 study with recordings from 2,600+ people" />
          <TechSourceCard icon="▶" title="COUGHVID" sub="25,000+ crowdsourced cough recordings" />
          <TechSourceCard icon="◐" title="ICBHI" sub="Respiratory sound recordings" />
        </div>

        <p className="mt-12 text-sm text-slate-600">
          More detail is in the{" "}
          <Link href="/docs#architecture" className="font-semibold text-pulmo-blue underline">
            architecture documentation
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
