"use client";

export const TOUR_STEPS = [
  { target: "experiment", text: "Change the mass AND the height (by at least 10 m), then press Run." },
  { target: "claim", text: "Type a claim, for example ‘Heavier balls fall faster’, and submit it." },
  { target: "graph", text: "Keep the mass at 1 kg and try heights of 5, 25 and 50 m. Watch the graph." },
  // The last step stays up until the test starts, so this is where the judge revises the claim.
  { target: "claim", text: "Does your claim still fit the graph? Update it to match what you saw, then take the final test." },
] as const;

/**
 * A 4-step guided tour for judge mode. The step follows the student's progress, so it never
 * gets out of step with what they have done. It floats over the page but never blocks it.
 */
export function JudgeTour({ step, onHide, onStartTest }: { step: number; onHide: () => void; onStartTest: () => void }) {
  const current = TOUR_STEPS[step - 1];
  if (!current) return null;
  const show = () => {
    const el = document.getElementById(current.target);
    // Centre the field that gets focus, not the whole card, so the tour panel never covers it on a phone.
    const field = el?.querySelector<HTMLElement>(current.target === "claim" ? "textarea" : "input, textarea, select, button");
    (field ?? el)?.scrollIntoView({ behavior: "smooth", block: "center" });
    field?.focus({ preventScroll: true });
  };
  return (
    <aside
      aria-label="Guided tour"
      className="fixed inset-x-3 bottom-3 z-40 rounded-2xl border border-accent/50 bg-surface p-4 shadow-xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96"
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">
          Step {step} of {TOUR_STEPS.length}
        </p>
        <ol className="flex gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((_, i) => (
            <li key={i} className={`h-1.5 w-6 rounded-full ${i < step ? "bg-accent" : "bg-surface-2"}`} />
          ))}
        </ol>
      </div>
      <p aria-live="polite" className="mt-2 font-medium leading-snug">
        {current.text}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="button" onClick={show} className="min-h-10 rounded-lg border border-accent px-4 text-sm font-semibold text-accent hover:bg-accent-soft">
          {step === TOUR_STEPS.length ? "Update my claim" : "Show me"}
        </button>
        {step === TOUR_STEPS.length && (
          <button type="button" onClick={onStartTest} className="min-h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-strong">
            Take the final test
          </button>
        )}
        <button type="button" onClick={onHide} className="ml-auto min-h-10 px-2 text-sm text-muted hover:text-ink">
          Hide tour
        </button>
      </div>
    </aside>
  );
}
