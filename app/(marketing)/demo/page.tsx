"use client";

import { useRef, useState } from "react";
import { BreathCounter } from "@/components/BreathCounter";
import { CoughRecorder } from "@/components/CoughRecorder";
import type { CoughCheck } from "@/lib/cough-detector";
import {
  MAX_AGE_MONTHS, fastBreathingThreshold, isPlausibleBreathCount, signsForAge, type ImciDecision, type ImciReason
} from "@/lib/imci-check";
import type { DemoCheckResult } from "@/app/api/demo-check/route";

const LEVEL: Record<ImciDecision["level"], { title: string; style: string }> = {
  hospital_now: { title: "Go to hospital now", style: "border-red-200 bg-red-50 text-red-900" },
  health_worker_today: { title: "See a health worker today", style: "border-amber-200 bg-amber-50 text-amber-900" },
  home_care: { title: "Care at home and keep watching", style: "border-emerald-200 bg-emerald-50 text-emerald-900" }
};

const REASON: Record<ImciReason, string> = {
  danger_sign: "You reported at least one danger sign.",
  fast_breathing_young_infant: "Fast breathing in a baby under 2 months is urgent.",
  fast_breathing: "Breathing is fast for this age, which can be a sign of pneumonia.",
  young_infant_cough: "A baby under 2 months with a cough should always be checked.",
  breathing_not_counted: "Breathing was not counted, so fast breathing cannot be ruled out.",
  no_warning_signs: "No danger signs were reported and breathing is not fast for this age."
};

export default function DemoPage() {
  const [cough, setCough] = useState<CoughCheck | null>(null);
  const [ageMonths, setAgeMonths] = useState(12);
  const [breaths, setBreaths] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<DemoCheckResult | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const signs = signsForAge(ageMonths);
  const unanswered = signs.filter((s) => answers[s.id] === undefined).length;
  const anySign = signs.some((s) => answers[s.id]);
  const badCount = breaths !== null && !isPlausibleBreathCount(breaths) && !anySign;

  // A result only describes the answers it was made from, so any change clears it.
  function change(update: () => void) {
    update();
    setResult(null);
    setError(null);
  }

  async function submit() {
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/demo-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ageMonths, breathsPerMin: breaths, answers, coughHeard: cough?.heard ?? null })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data as DemoCheckResult);
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (e) {
      setError((e as Error).message || "The demo is temporarily unavailable.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="bg-white">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <h1 className="text-center text-3xl font-bold tracking-tight text-pulmo-blue">LIVE DEMO</h1>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-slate-600">
          AI checks that the recording contains a cough. Fixed rules based on WHO guidance then decide how
          urgent it is. This is a demo and not medical advice. If a child is seriously ill, go to hospital
          or call 999.
        </p>

        <div className="mt-12 grid items-start gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div>
            <h2 className="text-center text-lg font-semibold text-pulmo-deep">1. Record a cough</h2>
            <p className="mb-5 mt-1 text-center text-sm text-slate-600">
              Optional. The recording stays on your device.
            </p>
            <CoughRecorder onResult={setCough} />
            <div aria-live="polite" className="mx-auto mt-5 max-w-[320px]">
              {cough && (
                <div
                  className={`rounded-xl border p-4 text-sm ${
                    cough.heard
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  <p className="font-semibold">{cough.heard ? "Cough heard" : "No cough heard"}</p>
                  <p className="mt-1">
                    {cough.heard
                      ? `Coughing starts at ${cough.startsSec.map((s) => `${s.toFixed(1)}s`).join(", ")}.`
                      : "Please record again, closer to the child and in a quiet place."}
                  </p>
                  <p className="mt-2 text-xs opacity-80">
                    This AI recognises the sound of a cough. It cannot tell which illness causes it, and
                    it does not change the result.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-8">
            <div>
              <h2 className="text-lg font-semibold text-pulmo-deep">2. Age and breathing</h2>
              <label className="mt-3 block text-sm text-pulmo-deep">
                Age:{" "}
                <span className="font-semibold">
                  {ageMonths === 0 ? "under 1 month" : `${ageMonths} month${ageMonths === 1 ? "" : "s"}`}
                </span>
                <input
                  type="range"
                  min={0}
                  max={MAX_AGE_MONTHS}
                  value={ageMonths}
                  onChange={(e) => change(() => setAgeMonths(Number(e.target.value)))}
                  className="mt-1 w-full"
                />
              </label>
              <p className="mb-3 mt-1 text-sm text-slate-600">
                Watch the child&apos;s chest while they are calm. At this age, {fastBreathingThreshold(ageMonths)}{" "}
                or more breaths a minute is fast.
              </p>
              <BreathCounter value={breaths} onChange={(n) => change(() => setBreaths(n))} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-pulmo-deep">3. Danger signs</h2>
              <p className="mt-1 text-sm text-slate-600">Answer every question about the child today.</p>
              <div className="mt-3 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                {signs.map((s) => (
                  <fieldset key={s.id} className="flex items-center justify-between gap-4 px-4 py-3">
                    <legend className="sr-only">{s.label}</legend>
                    <span aria-hidden className="text-sm text-pulmo-deep">{s.label}</span>
                    <div className="flex shrink-0 gap-2">
                      {([true, false] as const).map((v) => (
                        <label
                          key={String(v)}
                          className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-semibold focus-within:ring-2 focus-within:ring-pulmo-blue ${
                            answers[s.id] === v
                              ? v
                                ? "border-red-700 bg-red-700 text-white"
                                : "border-pulmo-deep bg-pulmo-deep text-white"
                              : "border-slate-300 text-slate-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name={s.id}
                            className="sr-only"
                            checked={answers[s.id] === v}
                            onChange={() => change(() => setAnswers((a) => ({ ...a, [s.id]: v })))}
                          />
                          {v ? "Yes" : "No"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={submit}
                disabled={sending || unanswered > 0 || badCount}
                className="w-full rounded-lg bg-pulmo-blue px-5 py-3 text-sm font-semibold text-white transition hover:bg-pulmo-medium disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-700"
              >
                {sending
                  ? "Checking…"
                  : unanswered > 0
                    ? `Answer ${unanswered} more question${unanswered === 1 ? "" : "s"}`
                    : badCount
                      ? "Count the breathing again"
                      : "See the result"}
              </button>
              {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
            </div>

            {result && (
              <div ref={resultRef} tabIndex={-1} className="scroll-mt-24 space-y-4 outline-none">
                <div className={`rounded-2xl border p-5 ${LEVEL[result.level].style}`}>
                  <h2 className="text-2xl font-bold">{LEVEL[result.level].title}</h2>
                  <p className="mt-1 text-sm">{REASON[result.reason]}</p>
                  {result.breathsPerMin !== null && (
                    <p className="mt-1 text-sm">Breathing: {result.breathsPerMin} a minute.</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-pulmo-surface p-5">
                  <h3 className="text-sm font-semibold text-pulmo-deep">Bangla guidance</h3>
                  <p lang="bn" className="bn font-bangla mt-2 text-base text-pulmo-deep">{result.banglaText}</p>
                  {result.audioUrl && <audio controls src={result.audioUrl} className="mt-3 w-full" />}
                  <p className="mt-2 text-xs text-slate-600">
                    Pre-written draft, not yet reviewed by a clinician. No AI wrote or chose it during this check.
                  </p>
                </div>

                {result.mustEscalate && (
                  <p className="rounded-2xl border border-slate-200 p-4 text-sm text-slate-700">
                    {result.escalatedTo ? (
                      <>
                        A demo alert was sent to {result.escalatedTo}. See it on the{" "}
                        <a href="/chw" className="font-semibold text-pulmo-blue underline">
                          health worker dashboard
                        </a>
                        . No real health worker was contacted.
                      </>
                    ) : (
                      "This result would alert a health worker, but the demo alert could not be saved right now."
                    )}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <p className="mx-auto mt-12 max-w-3xl text-center text-xs text-slate-600">
          Your age, breathing and danger-sign answers are saved without a name to the demo log. The rules are
          in <code className="font-mono">lib/imci-check.ts</code>.
        </p>
      </div>
    </section>
  );
}
