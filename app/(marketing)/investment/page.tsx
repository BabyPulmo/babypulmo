import type { Metadata } from "next";
import { Deck } from "./Deck";

const TITLE = "Invest in Baby Pulmo";
const DESCRIPTION =
  "Why childhood pneumonia needs earlier warning, what the Baby Pulmo prototype does today, and what funding would make possible.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/investment" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/investment" }
};

const SLIDES = ["Introduction", "The problem", "The solution", "Live demo", "The AI", "Why invest", "Roadmap", "The return", "The ask"];

const STEPS = [
  { title: "Hear", body: "AI in the browser checks that the recording contains a cough." },
  { title: "Check", body: "The caregiver counts breaths and answers questions about danger signs." },
  { title: "Decide", body: "Fixed rules based on WHO guidance set the urgency. No chatbot." },
  { title: "Alert", body: "An urgent case appears on the health worker's dashboard." }
];

const AI = [
  {
    status: "Working today",
    tone: "bg-pulmo-green text-white",
    items: [
      ["Cough detection", "YAMNet runs in the browser. The recording never leaves the device."],
      ["Health worker assistant", "A LangGraph agent answers questions in Bangla, using one sample case."],
      ["Guidance search", "Retrieval (RAG) finds passages by meaning, in English or Bangla. 10 samples so far."]
    ]
  },
  {
    status: "Online, no partner yet",
    tone: "bg-pulmo-gold text-pulmo-deep",
    items: [
      ["Three MCP servers", "Partner systems and AI assistants can use our rules, guidance search and a demo of health worker routing."]
    ]
  },
  {
    status: "Needs funding",
    tone: "bg-pulmo-deep text-white",
    items: [
      ["Illness model", "Wav2Vec2 training code is written. The model is not trained yet."],
      ["Offline and X-ray tools", "Early code only."]
    ]
  }
];

const REASONS = [
  { title: "Useful before the hard part", body: "WHO-based checks and health worker alerts already work in the demo, without an illness model." },
  { title: "Safer by design", body: "The same answers always give the same decision, so clinicians can review every rule." },
  { title: "Data that is hard to copy", body: "Clinician-labelled coughs from Bangladeshi children would be a lasting advantage. Funding lets us collect them." },
  { title: "Low running cost", body: "We estimate about $0.003 per check, from provider list prices. No measured spend yet." }
];

const ROADMAP = [
  { title: "Clinician review", body: "Doctors approve the rules and the Bangla guidance.", proof: "Signed-off rules and scripts" },
  { title: "WhatsApp pilot", body: "Ethics approval, then a small supervised pilot of the WHO-based check.", proof: "Children checked and referred" },
  { title: "Labelled recordings", body: "Collect coughs from children under 5, labelled by clinicians.", proof: "A dataset fit for training" },
  { title: "Illness model", body: "Train the model and test it on recordings it has never heard.", proof: "Measured accuracy" }
];

// Example: $1.5M buys 15% ($10M valuation). Each later funding round shrinks that share by a fifth.
const RETURNS = [
  { outcome: "The company fails", detail: "A real possibility at this stage", receives: "$0", multiple: "0x", yearly: "All money lost" },
  { outcome: "Sold for $30 million", detail: "After one more funding round", receives: "$3.6 million", multiple: "2.4x", yearly: "About 13% a year" },
  { outcome: "Sold for $120 million", detail: "After two more funding rounds", receives: "$11.5 million", multiple: "7.7x", yearly: "About 34% a year" }
];

const ASK = [
  { title: "Funding", body: "For clinician review, ethics approval, data collection and a first pilot, released by milestone." },
  { title: "Clinical partners", body: "Paediatricians to review the guidance and label recordings." },
  { title: "Field partners", body: "Hospitals and NGOs with community health workers." }
];

const HEADING = "text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl xl:text-5xl";
const BUTTON = "inline-flex items-center rounded-lg px-6 py-3.5 text-base font-semibold shadow-sm transition";

export default function InvestmentPage() {
  return (
    <Deck titles={SLIDES}>
      <Slide className="bg-pulmo-deep text-white">
        <p className="text-base font-semibold text-pulmo-gold">Baby Pulmo</p>
        <h1 className="mt-4 max-w-4xl text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl xl:text-7xl">
          Hear the cough. Act in time.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-slate-200 xl:text-2xl">
          We are building an early warning tool that helps families in rural Bangladesh see when a
          coughing child needs a health worker.
        </p>
        <Waveform />
        <p className="mt-6 text-base text-slate-300">Working prototype. Not a medical device.</p>
      </Slide>

      <Slide className="bg-white">
        <h2 className={`${HEADING} max-w-4xl`}>Pneumonia is treatable. Children still die because care comes too late.</h2>
        <dl className="mt-10 grid gap-8 md:grid-cols-[1.6fr_1fr] md:gap-14">
          <div>
            <dt className="text-lg text-slate-700 xl:text-xl">Children under 5 who died of pneumonia worldwide in 2019</dt>
            <dd className="mt-2 text-6xl font-bold tracking-tight text-pulmo-blue sm:text-8xl xl:text-9xl">740,180</dd>
          </div>
          <div className="space-y-8 md:border-l md:border-slate-200 md:pl-10">
            <div>
              <dt className="text-lg text-slate-700">Of all deaths of children under 5</dt>
              <dd className="mt-1 text-5xl font-bold">14%</dd>
            </div>
            <div>
              <dt className="text-lg text-slate-700">Child pneumonia deaths in Bangladesh in 2018</dt>
              <dd className="mt-1 text-5xl font-bold">12,000+</dd>
            </div>
          </div>
        </dl>
        <p className="mt-10 max-w-3xl text-lg text-slate-700">
          Parents often cannot tell a common cold from an emergency, and the clinic may be far away.
        </p>
        <p className="mt-4 text-sm text-slate-600">
          Sources:{" "}
          <Source href="https://www.who.int/en/news-room/fact-sheets/detail/pneumonia">WHO</Source> (worldwide),{" "}
          <Source href="https://www.unicef.org/bangladesh/en/press-releases/one-child-dies-pneumonia-every-39-seconds-agencies-warn">
            UNICEF
          </Source>{" "}
          (Bangladesh)
        </p>
      </Slide>

      <Slide className="bg-pulmo-surface">
        <h2 className={`${HEADING} max-w-4xl`}>From a cough to a health worker, in four steps</h2>
        <ol className="mt-12 grid gap-8 md:grid-cols-4 md:gap-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t-4 border-pulmo-blue pt-5">
              <span className="text-lg font-semibold text-pulmo-blue">{i + 1}</span>
              <h3 className="mt-1 text-3xl font-bold">{s.title}</h3>
              <p className="mt-3 text-lg leading-snug text-slate-700">{s.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-12 max-w-3xl text-lg text-slate-700">
          The web demo does this today. Next, the same check comes to WhatsApp in Bangla, so families
          need no new app.
        </p>
      </Slide>

      <Slide className="bg-pulmo-blue text-white">
        <h2 className={`${HEADING} max-w-3xl`}>See it work</h2>
        <p className="mt-4 max-w-2xl text-lg text-white xl:text-xl">
          Record a cough, answer the questions, then watch the alert reach the health worker.
        </p>
        <div className="mt-10 flex flex-wrap gap-4">
          <NewTab href="/demo" className={`${BUTTON} bg-white text-pulmo-blue hover:bg-slate-100`}>
            1. Check a child
          </NewTab>
          <NewTab href="/chw" className={`${BUTTON} border border-white/60 text-white hover:bg-white/10`}>
            2. See the alert
          </NewTab>
        </div>
        <div className="mt-12 max-w-3xl rounded-2xl bg-white p-6 text-pulmo-deep sm:p-8">
          <h3 className="text-xl font-bold">Example: 9 months old, 56 breaths a minute</h3>
          <p className="mt-2 text-lg text-slate-700">
            WHO counts 50 or more breaths a minute as fast breathing at this age. Baby Pulmo says
            &ldquo;See a health worker today&rdquo; and sends the alert.
          </p>
        </div>
      </Slide>

      <Slide className="bg-white">
        <h2 className={`${HEADING} max-w-4xl`}>AI listens. Fixed rules decide.</h2>
        <p className="mt-4 max-w-3xl text-lg text-slate-700">
          We keep AI away from medical decisions on purpose, and we are open about what is ready.
        </p>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {AI.map((group) => (
            <div key={group.status}>
              <h3 className={`inline-block rounded-md px-3 py-1.5 text-base font-semibold ${group.tone}`}>{group.status}</h3>
              <dl className="mt-5 space-y-5">
                {group.items.map(([name, body]) => (
                  <div key={name}>
                    <dt className="text-xl font-bold">{name}</dt>
                    <dd className="mt-1 text-base leading-snug text-slate-700 xl:text-lg">{body}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </Slide>

      <Slide className="bg-pulmo-surface">
        <h2 className={`${HEADING} max-w-4xl`}>Why invest now</h2>
        <div className="mt-10 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {REASONS.map((r) => (
            <div key={r.title}>
              <h3 className="text-2xl font-bold">{r.title}</h3>
              <p className="mt-2 text-lg leading-snug text-slate-700">{r.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 rounded-2xl bg-pulmo-deep p-6 text-white sm:p-8">
          <p className="text-xl font-semibold xl:text-2xl">
            In 2022 Pfizer bought ResApp Health, a company that analyses coughs on a smartphone, for
            about A$179 million.
          </p>
          <p className="mt-2 text-base text-slate-200">
            It shows interest in this field. It does not prove our product.{" "}
            <Source href="https://www.startupdaily.net/topic/asx/pharma-giant-pfizer-wins-over-telehealth-startup-resapp-health-with-179-million-takeover/">
              Startup Daily
            </Source>
          </p>
        </div>
      </Slide>

      <Slide className="bg-white">
        <h2 className={`${HEADING} max-w-4xl`}>Each stage proves something before the next begins</h2>
        <ol className="mt-12 grid gap-8 md:grid-cols-4 md:gap-6">
          {ROADMAP.map((r, i) => (
            <li key={r.title} className="flex flex-col border-t-4 border-pulmo-green pt-5">
              <h3 className="text-2xl font-bold">
                {i + 1}. {r.title}
              </h3>
              <p className="mt-3 text-lg leading-snug text-slate-700">{r.body}</p>
              <p className="mt-4 text-base text-slate-700">
                <strong className="block text-pulmo-green">What it proves</strong>
                {r.proof}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-12 max-w-3xl text-lg text-slate-700">
          Today we have no trained illness model, no clinical results and no signed partner. This plan
          is how we change that.
        </p>
      </Slide>

      <Slide className="bg-pulmo-surface">
        <h2 className={`${HEADING} max-w-4xl`}>What an investor could earn</h2>
        <p className="mt-4 max-w-3xl text-lg text-slate-700">
          Example: $1.5 million invested for a 15% share, with a sale after 7 years.
        </p>
        <table className="mt-6 w-full text-left">
          <thead className="text-base text-slate-700">
            <tr>
              <th scope="col" className="pb-3 pr-4 font-semibold">Outcome</th>
              <th scope="col" className="hidden pb-3 pr-4 font-semibold sm:table-cell">Investor receives</th>
              <th scope="col" className="pb-3 font-semibold">Return</th>
            </tr>
          </thead>
          <tbody>
            {RETURNS.map((o) => (
              <tr key={o.outcome} className="border-t border-slate-300 align-top">
                <th scope="row" className="py-4 pr-4 font-normal">
                  <span className="block text-xl font-bold sm:text-2xl">{o.outcome}</span>
                  <span className="text-base text-slate-700">{o.detail}</span>
                  <span className="block text-base text-slate-700 sm:hidden">Investor receives {o.receives}</span>
                </th>
                <td className="hidden py-4 pr-4 text-2xl font-bold sm:table-cell">{o.receives}</td>
                <td className="py-4">
                  <span className="block text-3xl font-bold leading-none text-pulmo-blue sm:text-4xl">{o.multiple}</span>
                  <span className="mt-1 block text-base text-slate-700">{o.yearly}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-6 max-w-3xl text-lg text-slate-700">
          We expect health programmes and NGOs to pay, not families. At $2 per child a year, 250,000
          children would bring in $500,000 a year.
        </p>
        <p className="mt-3 max-w-3xl text-base text-slate-700">
          These are examples, not forecasts or an offer. We have no revenue yet. Each later funding
          round is assumed to reduce the investor&apos;s share by a fifth.
        </p>
      </Slide>

      <Slide className="bg-pulmo-deep text-white">
        <h2 className={`${HEADING} max-w-4xl`}>Help us reach the first children safely</h2>
        <dl className="mt-10 grid gap-8 md:grid-cols-3">
          {ASK.map((a) => (
            <div key={a.title}>
              <dt className="text-2xl font-bold text-pulmo-gold">{a.title}</dt>
              <dd className="mt-2 text-lg leading-snug text-slate-200">{a.body}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-12 flex flex-wrap gap-4">
          <a href="mailto:hello@babypulmo.com" className={`${BUTTON} bg-white text-pulmo-deep hover:bg-slate-100`}>
            hello@babypulmo.com
          </a>
          <NewTab href="/docs#current-status" className={`${BUTTON} border border-white/50 text-white hover:bg-white/10`}>
            See the full status
          </NewTab>
        </div>
        <p className="mt-12 text-2xl font-semibold xl:text-3xl">So no cough goes unheard.</p>
      </Slide>
    </Deck>
  );
}

function Slide({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <section data-slide className={`deck-slide flex items-center ${className}`}>
      <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-12">{children}</div>
    </section>
  );
}

// Opens beside the deck, so the presenter keeps their place.
function NewTab({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener" className={className}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Source({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
      {children}
    </a>
  );
}

// Three bursts, the shape of a coughing fit.
const BARS = Array.from({ length: 72 }, (_, i) => {
  const burst = Math.max(...[12, 34, 57].map((c) => Math.exp(-((i - c) ** 2) / 14)));
  return Math.round(6 + burst * 80 * (0.65 + 0.35 * Math.abs(Math.sin(i * 2.4))));
});

function Waveform() {
  return (
    <svg viewBox="0 0 720 100" className="mt-10 w-full max-w-4xl" aria-hidden="true">
      {BARS.map((h, i) => (
        <rect
          key={i}
          x={i * 10 + 2}
          y={50 - h / 2}
          width="5"
          height={h}
          rx="2.5"
          className={`deck-bar ${h > 30 ? "fill-pulmo-gold" : "fill-slate-500"}`}
          style={{ animationDelay: `${i * 18}ms` }}
        />
      ))}
    </svg>
  );
}
