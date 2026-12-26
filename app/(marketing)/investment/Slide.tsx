export const HEADING = "text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl xl:text-5xl";
export const BUTTON = "inline-flex items-center rounded-lg px-6 py-3.5 text-base font-semibold shadow-sm transition";

/** One full-height section of a Deck. */
export function Slide({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <section data-slide className={`deck-slide flex items-center ${className}`}>
      <div className="mx-auto w-full max-w-7xl px-6 py-16 md:py-12">{children}</div>
    </section>
  );
}
