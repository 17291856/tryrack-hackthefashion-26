import { CompareSlider } from "./CompareSlider";

/**
 * A real Clothsy AI result saved from the live 3-layer run on 12 Dec 2026, shown up front
 * so the output can be judged without an access code, credits or a live API.
 */
export function RecordedRun() {
  return (
    <section
      id="recorded-run"
      aria-labelledby="recorded-h"
      className="mb-8 grid gap-5 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-[220px_1fr] sm:items-center sm:p-5"
    >
      <div className="mx-auto w-full max-w-[220px]">
        <CompareSlider
          before="/samples/model-studio.jpg"
          after="/samples/recorded-3layer.jpg"
          alt="Sample model wearing indigo jeans, a sage knit sweater and a tan suede jacket"
        />
      </div>
      <div>
        <h2 id="recorded-h" className="font-serif text-2xl tracking-tight">
          Three pieces, layered on one photo
        </h2>
        <p className="mt-2 text-sm text-stone-600">
          Drag the slider. Jeans went on first, then the sweater on that result, then the jacket — three chained Clothsy AI try-ons.
        </p>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {[
            ["Jeans", "15.6s"],
            ["Sweater", "18.0s"],
            ["Jacket", "24.4s"],
            ["Full outfit", "60.7s"],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] uppercase tracking-wider text-stone-500">{k}</dt>
              <dd className="font-serif text-xl tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          Recorded from the live API on 12 December 2026, not rendered just now. The person and garments are AI-generated sample images.
        </p>
      </div>
    </section>
  );
}
