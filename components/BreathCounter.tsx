"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_BREATHS, MIN_BREATHS, isPlausibleBreathCount } from "@/lib/imci-check";

const COUNT_SECONDS = 60;

// WHO IMCI counts breaths over a full minute while the child is calm. Shorter counts
// scaled up are less reliable, so the timer always runs for 60 seconds.
export function BreathCounter({
  value,
  onChange
}: {
  value: number | null;
  onChange: (n: number | null) => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [taps, setTaps] = useState(0);
  const tapsRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const counting = secondsLeft !== null;

  function stopTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setSecondsLeft(null);
  }
  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  function start() {
    tapsRef.current = 0;
    setTaps(0);
    onChange(null);
    setSecondsLeft(COUNT_SECONDS);
    const endsAt = Date.now() + COUNT_SECONDS * 1000;
    timerRef.current = setInterval(() => {
      const left = Math.ceil((endsAt - Date.now()) / 1000);
      if (left > 0) return setSecondsLeft(left);
      stopTimer();
      onChange(tapsRef.current);
    }, 200);
  }

  function tap() {
    tapsRef.current += 1;
    setTaps(tapsRef.current);
  }

  return (
    <div>
      {counting ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={tap}
            className="w-full touch-manipulation select-none rounded-xl bg-pulmo-blue px-4 py-6 text-center text-white transition active:bg-pulmo-medium"
          >
            <span className="block text-3xl font-bold">{taps}</span>
            <span className="text-sm">Tap once for each breath</span>
          </button>
          <div className="flex items-center justify-between text-sm text-slate-600">
            <span>{secondsLeft} seconds left</span>
            <button type="button" onClick={stopTimer} className="font-semibold text-pulmo-blue underline">
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={start}
            className="rounded-lg bg-pulmo-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pulmo-medium"
          >
            {value === null ? "Start 60-second count" : "Count again"}
          </button>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            or enter your own count
            <input
              type="number"
              inputMode="numeric"
              min={MIN_BREATHS}
              max={MAX_BREATHS}
              value={value ?? ""}
              onChange={(e) => onChange(e.target.value === "" ? null : Math.round(Number(e.target.value)))}
              className="w-20 rounded-lg border border-slate-300 px-2 py-2 text-pulmo-deep"
            />
          </label>
        </div>
      )}
      {!counting && value !== null && !isPlausibleBreathCount(value) && (
        <p className="mt-2 text-sm text-red-700">
          {value} breaths in a minute does not look right. Please count again.
        </p>
      )}
    </div>
  );
}
