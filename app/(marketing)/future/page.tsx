import type { Metadata } from "next";
import { Deck } from "../investment/Deck";
import { BUTTON, HEADING, Slide } from "../investment/Slide";
import { AnswerArt, HeroArt, HoldArt, InsideArt, PlaceArt, PlugArt } from "./Art";

export const metadata: Metadata = {
  title: "Future plan · Baby Pulmo",
  description: "What investment would let us build: a low-cost Type-C chest probe that works with a family's own phone."
};

const SLIDES = ["Introduction", "How it would work", "Inside the probe", "Safety", "The plan", "What funding makes possible"];

const STEPS = [
  { Art: PlugArt, title: "Plug it in", body: "The probe connects to the phone's Type-C port. The phone powers it." },
  { Art: PlaceArt, title: "Place it", body: "A picture and a Bangla voice show where to put it on the chest." },
  { Art: HoldArt, title: "Hold still", body: "Listen for about 15 seconds at each point. If it is too noisy, the app asks again." },
  { Art: AnswerArt, title: "Know what to do", body: "Lung sounds are added to breathing rate and danger signs to give a clear next step." }
];

const PARTS = [
  { name: "Soft cover", body: "Gentle on skin and easy to wipe clean" },
  { name: "Chest piece", body: "Collects sound, like a stethoscope" },
  { name: "Microphone", body: "Picks up breathing sounds" },
  { name: "Sound chip", body: "Turns the sound into data for the phone" },
  { name: "Type-C cable", body: "Carries power and sound, so no battery is needed" }
];

const SAFETY = [
  { title: "Never says a child is healthy", body: "A clear recording can still miss pneumonia, so the app will never promise that all is well." },
  { title: "Sound can only raise the alarm", body: "Lung sounds can make a case more urgent, never less. Danger signs and fast breathing always come first." },
  { title: "No guessing", body: "If a recording is poor, the app asks to try again or to see a health worker." },
  { title: "Health workers first", body: "Trained workers use the probe before any family does. Homes come only after it is proven safe." }
];

const PLAN = [
  { title: "Test", time: "1 to 2 months", body: "Try digital stethoscopes that are already on sale with our app.", proof: "Phones can record clear lung sounds" },
  { title: "Prototype", time: "2 to 4 months", body: "Build the first Type-C probe and an Android app for it.", proof: "It works on common phones" },
  { title: "Study", time: "6 to 12 months", body: "With ethics approval, doctors record and label children's lung sounds. We train the AI on them.", proof: "Measured accuracy" },
  { title: "Health workers", time: "After approval", body: "Make a first small batch for community health workers.", proof: "Children reach care sooner" },
  { title: "Homes", time: "Once proven safe", body: "Offer the probe to families, for use with their own phone.", proof: "Parents can use it safely" }
];

const FUNDING = [
  { title: "The probe and the app", body: "Prototypes, an Android app and a first small batch from a factory." },
  { title: "Proof", body: "Ethics approval, doctors' time, labelled recordings and a trained model." },
  { title: "Permission and people", body: "Medical device approval, a clinical lead and training for health workers." }
];

export default function FuturePage() {
  return (
    <Deck titles={SLIDES}>
      <Slide className="bg-pulmo-deep text-white">
        <div className="grid items-center gap-10 md:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="inline-block rounded-md bg-pulmo-gold px-3 py-1.5 text-base font-semibold text-pulmo-deep">
              Future plan. Not built yet.
            </p>
            <h1 className="mt-6 text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl xl:text-6xl">
              Turn a family&apos;s own phone into a chest listener
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-200 xl:text-xl">
              With investment, we will build a low-cost probe that plugs into a phone&apos;s Type-C port
              and records lung sounds. Our app will guide the parent in Bangla.
            </p>
            <p className="mt-6 text-base text-slate-300">Today, Baby Pulmo needs only a phone and checks coughs, breathing and danger signs.</p>
          </div>
          <figure>
            <HeroArt />
            <figcaption className="mt-2 text-center text-sm text-slate-300">Concept drawing</figcaption>
          </figure>
        </div>
      </Slide>

      <Slide className="bg-white">
        <h2 className={`${HEADING} max-w-4xl`}>Simple enough for a worried parent at night</h2>
        <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {STEPS.map(({ Art, title, body }, i) => (
            <li key={title}>
              <Art />
              <h3 className="mt-5 text-2xl font-bold">
                {i + 1}. {title}
              </h3>
              <p className="mt-2 text-lg leading-snug text-slate-700">{body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-3xl text-base text-slate-700">Concept drawings. The final design will change as families and health workers test it.</p>
      </Slide>

      <Slide className="bg-pulmo-surface">
        <h2 className={`${HEADING} max-w-4xl`}>Cheap parts, because the phone does the hard work</h2>
        <div className="mt-8 grid items-center gap-10 lg:grid-cols-[1.25fr_1fr]">
          <InsideArt />
          <ol className="space-y-4">
            {PARTS.map((p, i) => (
              <li key={p.name} className="flex gap-4">
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-pulmo-blue text-base font-bold text-white">{i + 1}</span>
                <span>
                  <strong className="block text-xl">{p.name}</strong>
                  <span className="text-base text-slate-700">{p.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <p className="mt-8 max-w-4xl text-lg text-slate-700">
          <strong className="text-pulmo-deep">Our target is $6 to $12 to make each probe.</strong> This is an
          early estimate, not a supplier quote. It does not include the study or approval, which will cost far more.
        </p>
      </Slide>

      <Slide className="bg-white">
        <h2 className={`${HEADING} max-w-4xl`}>The biggest risk is false comfort, so safety comes first</h2>
        <div className="mt-10 grid gap-x-12 gap-y-9 md:grid-cols-2">
          {SAFETY.map((s) => (
            <div key={s.title} className="border-t-4 border-pulmo-green pt-5">
              <h3 className="text-2xl font-bold">{s.title}</h3>
              <p className="mt-2 text-lg leading-snug text-slate-700">{s.body}</p>
            </div>
          ))}
        </div>
      </Slide>

      <Slide className="bg-pulmo-surface">
        <h2 className={`${HEADING} max-w-4xl`}>Five stages, from a first test to family homes</h2>
        <ol className="mt-12 grid gap-8 md:grid-cols-5 md:gap-5">
          {PLAN.map((p, i) => (
            <li key={p.title} className="relative flex flex-col border-t-4 border-pulmo-blue pt-7">
              <span aria-hidden="true" className="absolute -top-[1.15rem] left-0 flex h-8 w-8 items-center justify-center rounded-full bg-pulmo-blue text-base font-bold text-white">
                {i + 1}
              </span>
              <h3 className="text-2xl font-bold">{p.title}</h3>
              <p className="mt-1 text-base font-semibold text-pulmo-blue">{p.time}</p>
              <p className="mt-3 text-base leading-snug text-slate-700 xl:text-lg xl:leading-snug">{p.body}</p>
              <p className="mt-4 text-base text-slate-700">
                <strong className="block text-pulmo-green">What it proves</strong>
                {p.proof}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-3xl text-lg text-slate-700">
          Times are early estimates. If a stage does not prove its point, we stop and fix it before spending on the next.
        </p>
      </Slide>

      <Slide className="bg-pulmo-deep text-white">
        <h2 className={`${HEADING} max-w-4xl`}>What your investment makes possible</h2>
        <dl className="mt-10 grid gap-8 md:grid-cols-3">
          {FUNDING.map((f) => (
            <div key={f.title}>
              <dt className="text-2xl font-bold text-pulmo-gold">{f.title}</dt>
              <dd className="mt-2 text-lg leading-snug text-slate-200">{f.body}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-12 flex flex-wrap gap-4">
          <a href="mailto:hello@babypulmo.com" className={`${BUTTON} bg-white text-pulmo-deep hover:bg-slate-100`}>
            hello@babypulmo.com
          </a>
          <a href="/investment" className={`${BUTTON} border border-white/50 text-white hover:bg-white/10`}>
            See the investment case
          </a>
        </div>
        <p className="mt-12 text-2xl font-semibold xl:text-3xl">A phone in every home. A listener for every chest.</p>
      </Slide>
    </Deck>
  );
}
