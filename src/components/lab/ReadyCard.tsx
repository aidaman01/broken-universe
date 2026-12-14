"use client";

export function ReadyCard({
  runs,
  needed,
  hasClaim,
  onStart,
  highlight,
}: {
  runs: number;
  needed: number;
  hasClaim: boolean;
  onStart: () => void;
  highlight?: boolean;
}) {
  const ready = runs >= needed && hasClaim;
  return (
    <section aria-labelledby="ready-title" className={`rounded-2xl border p-5 ${highlight && ready ? "border-accent bg-accent-soft" : "border-border bg-surface"}`}>
      <h2 id="ready-title" className="text-base font-semibold tracking-tight">
        Prove it
      </h2>
      <p className="mt-1 text-sm text-muted">Predict three experiments you have never run. Code checks your numbers.</p>
      <ul className="mt-3 space-y-1.5 text-sm">
        <Check done={runs >= needed}>
          {Math.min(runs, needed)} of {needed} runs{runs >= needed ? "" : " (example runs don't count)"}
        </Check>
        <Check done={hasClaim}>A claim in your own words</Check>
      </ul>
      <button
        type="button"
        onClick={onStart}
        disabled={!ready}
        className="mt-4 min-h-12 w-full rounded-xl border-2 border-accent px-4 font-semibold text-accent transition hover:bg-accent hover:text-accent-ink disabled:cursor-not-allowed disabled:border-border disabled:text-muted disabled:hover:bg-transparent"
      >
        I&apos;m ready for the final test
      </button>
    </section>
  );
}

function Check({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-accent text-accent-ink" : "border border-border text-muted"}`}
        aria-hidden="true"
      >
        {done ? "✓" : ""}
      </span>
      <span className={done ? "" : "text-muted"}>
        <span className="sr-only">{done ? "Done: " : "Not yet: "}</span>
        {children}
      </span>
    </li>
  );
}
