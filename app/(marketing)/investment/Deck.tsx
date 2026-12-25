"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const NEXT_KEYS = ["ArrowRight", "ArrowDown", "PageDown", " "];
const BACK_KEYS = ["ArrowLeft", "ArrowUp", "PageUp"];

/** Full-height sections that can be stepped through with the keyboard while presenting. */
export function Deck({ titles, children }: { titles: string[]; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const goTo = useCallback((index: number) => {
    const slides = root.current?.querySelectorAll<HTMLElement>("[data-slide]");
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    slides?.[index]?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, []);

  useEffect(() => {
    const slides = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-slide]") ?? []);
    // A slide is active when it crosses the middle of the screen.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(slides.indexOf(e.target as HTMLElement));
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    slides.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      // Space must still press a focused button or link.
      if (e.key === " " && (e.target as HTMLElement).closest("a, button")) return;
      const step = NEXT_KEYS.includes(e.key) ? 1 : BACK_KEYS.includes(e.key) ? -1 : 0;
      const target = active + step;
      if (step === 0 || target < 0 || target >= titles.length) return;
      e.preventDefault();
      goTo(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, goTo, titles.length]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullscreen = async () => {
    const current = active;
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.current?.requestFullscreen();
    // The page reflows, so return to the slide that was showing.
    requestAnimationFrame(() => goTo(current));
  };

  return (
    <div ref={root} className="deck bg-white">
      {children}
      <div className="fixed bottom-5 right-5 z-40 hidden items-center gap-1 rounded-full border border-slate-200 bg-white/95 p-1.5 text-pulmo-deep shadow-lg md:flex">
        <DeckButton label="Previous section" onClick={() => goTo(active - 1)} disabled={active === 0}>
          ←
        </DeckButton>
        <span className="min-w-[3.5rem] text-center text-sm font-semibold tabular-nums" aria-live="polite">
          <span className="sr-only">{titles[active]}, </span>
          {active + 1} / {titles.length}
        </span>
        <DeckButton
          label="Next section"
          onClick={() => goTo(active + 1)}
          disabled={active === titles.length - 1}
        >
          →
        </DeckButton>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="h-10 rounded-full bg-pulmo-blue px-4 text-sm font-semibold text-white transition hover:bg-pulmo-medium"
        >
          {fullscreen ? "Exit" : "Present"}
        </button>
      </div>
    </div>
  );
}

function DeckButton({
  label,
  onClick,
  disabled,
  children
}: {
  label: string;
  onClick: () => void;
  disabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="h-10 w-10 rounded-full text-lg transition hover:bg-pulmo-surface disabled:opacity-30"
    >
      {children}
    </button>
  );
}
