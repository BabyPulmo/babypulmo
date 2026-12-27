import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Project score · Baby Pulmo",
  description: "How Baby Pulmo scored in an AI-assisted review on 27 December 2026: what works, what is missing and what to fix first.",
  alternates: { canonical: "/score" }
};

interface Score {
  name: string;
  score: number;
  max: number;
  why: string;
}

const QUALITY: Score[] = [
  { name: "Impact", score: 9, max: 20, why: "A serious problem and clear users, but no measured benefit yet." },
  { name: "Creativity", score: 10, max: 20, why: "Cough detection on the device with fixed rules is a good design. Offline use and Bangla audio do not work yet." },
  { name: "Validity and commercial viability", score: 8, max: 20, why: "The core check works and is tested. There is no clinician review, pilot or buyer." },
  { name: "Relevance and technical quality", score: 10, max: 20, why: "Strong clinical limits and database access rules. No privacy notice, consent step or health-record integration." },
  { name: "Presentation", score: 6, max: 20, why: "The video is clear and within three minutes, but it shows mock-ups and some claims that are not true yet." }
];

const CAPABILITY: Score[] = [
  { name: "Health domain knowledge", score: 15, max: 30, why: "The rules use WHO breathing limits and danger signs. No clinician has checked them." },
  { name: "AI depth", score: 16, max: 35, why: "AI is kept out of medical decisions on purpose. The illness model is not trained, and the assistant uses one sample case." },
  { name: "Governance and operations", score: 17, max: 35, why: "Testing and deployment are automated. Monitoring, privacy and business operations need work." }
];

const WORKS = [
  "All 28 automated tests passed.",
  "The live rules gave the expected answer in all four cases tried.",
  "A missing answer never counts as “safe”.",
  "The website says openly what is not ready."
];

const FIXES = [
  { title: "Bring the working check to WhatsApp", body: "WhatsApp screening waits for an illness model that does not exist yet. The WHO-based check runs only on the website and the partner service." },
  { title: "Get the rules and Bangla text reviewed", body: "A paediatrician needs to check and approve them before any family uses them." },
  { title: "Replace the video", body: "It says the cough model is trained. It is not. The new video should show the real product." },
  { title: "Make the health worker assistant reliable", body: "One of four test answers came back in Chinese instead of Bangla, and another suggested a medicine, which it must never do." },
  { title: "Protect privacy", body: "Add a privacy notice and a consent step, and keep phone numbers out of the audit log." },
  { title: "Run a small supervised pilot", body: "Measure whether children reach care sooner, and find a health programme willing to pay." }
];

const total = (rows: Score[]) => rows.reduce((sum, r) => sum + r.score, 0);

export default function ScorePage() {
  return (
    <div className="mx-auto max-w-5xl space-y-16 px-6 py-16 text-pulmo-deep">
      <section>
        <h1 className="text-4xl font-bold tracking-tight">Project score</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-700">
          Baby Pulmo is a careful prototype with good safety engineering. It loses points because no
          clinician, family or customer has tested it yet.
        </p>
        <dl className="mt-8 grid gap-4 sm:grid-cols-2">
          <Total label="Project quality" value={total(QUALITY)} />
          <Total label="Team capability shown" value={total(CAPABILITY)} />
        </dl>
        <p className="mt-4 max-w-2xl text-sm text-slate-600">
          Reviewed on 27 December 2026 by Claude, an AI assistant, at the project lead&apos;s request,
          using a published judging framework. This is not an official result, and no human judge has
          scored it.
        </p>
      </section>

      <ScoreTable title="Project quality" rows={QUALITY} />
      <ScoreTable title="Team capability shown" rows={CAPABILITY} />

      <section>
        <h2 className="text-2xl font-bold">What works</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-slate-700">
          {WORKS.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-2xl font-bold">What to fix first</h2>
        <ol className="mt-6 space-y-5">
          {FIXES.map((f, i) => (
            <li key={f.title} className="border-t border-slate-200 pt-5">
              <h3 className="text-lg font-semibold">
                {i + 1}. {f.title}
              </h3>
              <p className="mt-1 max-w-3xl text-slate-700">{f.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-2xl font-bold">How it was checked</h2>
        <p className="mt-4 max-w-3xl text-slate-700">
          The review read the source code, ran the tests, called the live services and checked the
          video&apos;s script and sample frames. It did not include a live presentation. See the{" "}
          <Link href="/docs#current-status" className="text-pulmo-medium underline">
            current status
          </Link>{" "}
          or the{" "}
          <a href="https://github.com/BabyPulmo/babypulmo/tree/24f89f6" className="text-pulmo-medium underline">
            version of the code that was reviewed
          </a>
          .
        </p>
      </section>
    </div>
  );
}

function Total({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <dt className="text-slate-700">{label}</dt>
      <dd className="mt-1 text-5xl font-bold text-pulmo-blue">
        {value}
        <span className="text-xl font-semibold text-slate-600"> / 100</span>
      </dd>
    </div>
  );
}

function ScoreTable({ title, rows }: { title: string; rows: Score[] }) {
  return (
    <section>
      <h2 className="text-2xl font-bold">{title}</h2>
      <table className="mt-4 w-full text-left">
        <thead className="text-sm text-slate-600">
          <tr>
            <th scope="col" className="pb-2 pr-4 font-semibold">Area</th>
            <th scope="col" className="pb-2 font-semibold sm:pr-4">Score</th>
            <th scope="col" className="hidden pb-2 font-semibold sm:table-cell">Why</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name} className="border-t border-slate-200 align-top">
              <th scope="row" className="py-4 pr-4 font-semibold sm:w-56">
                {r.name}
                <span className="mt-1 block text-sm font-normal text-slate-700 sm:hidden">{r.why}</span>
              </th>
              <td className="whitespace-nowrap py-4 sm:w-40 sm:pr-4">
                <strong>{r.score}</strong> / {r.max}
                <span aria-hidden="true" className="mt-2 block h-2 w-16 overflow-hidden rounded-full bg-slate-200 sm:w-28">
                  <span className="block h-full bg-pulmo-blue" style={{ width: `${(r.score / r.max) * 100}%` }} />
                </span>
              </td>
              <td className="hidden py-4 text-slate-700 sm:table-cell">{r.why}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
