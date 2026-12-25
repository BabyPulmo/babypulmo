import Link from "next/link";

export function CtaBanner() {
  return (
    <div className="rounded-2xl bg-pulmo-blue px-8 py-10 text-white shadow-md sm:px-12">
      <h2 className="text-2xl font-semibold">Help us get this ready for real use.</h2>
      <p className="mt-2 max-w-2xl text-white/90">
        We are looking for clinicians to review the guidance and partners who can help collect
        clinician-labelled cough recordings from children under 5.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/docs"
          className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-pulmo-blue shadow-sm transition hover:bg-slate-100"
        >
          Read the documentation
        </Link>
        <a
          href="mailto:hello@babypulmo.com"
          className="rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
        >
          Contact us
        </a>
      </div>
    </div>
  );
}
