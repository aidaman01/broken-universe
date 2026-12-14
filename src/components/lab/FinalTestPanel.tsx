"use client";

import { useId, useState } from "react";
import { formatControlValue } from "@/lib/format";
import { CONTROLS, OUTPUTS } from "@/lib/sim/controls";
import type { Setup, World } from "@/lib/sim/types";
import { SimCanvas } from "./SimCanvas";

function parseNumber(raw: string): number | null {
  const n = Number(raw.replace(",", ".").trim());
  return raw.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

export function FinalTestPanel({ world, setups, onSubmit }: { world: World; setups: Setup[]; onSubmit: (predictions: (number | null)[], statement: string) => void }) {
  const id = useId();
  const [values, setValues] = useState<string[]>(() => setups.map(() => ""));
  const [statement, setStatement] = useState("");
  const output = OUTPUTS[world.primaryOutput];
  const parsed = values.map(parseNumber);
  const complete = parsed.every((v) => v !== null);

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-2xl border-2 border-accent/60 bg-surface p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Final test</p>
      <h2 id={`${id}-title`} className="mt-1 text-xl font-semibold tracking-tight">
        Predict three experiments you have never run
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        The Run button is locked. Use your log and graph to predict the {output.label.toLowerCase()} for each setup. A prediction within 15% counts, and you need 2 of 3 to pass.
      </p>

      <form
        className="mt-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (complete) onSubmit(parsed, statement);
        }}
      >
        <ol className="space-y-4">
          {setups.map((setup, i) => (
            <li key={i} className="rounded-xl border border-border bg-bg p-4">
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="sm:w-40 sm:shrink-0">
                  <div className="overflow-hidden rounded-lg border border-border">
                    <SimCanvas worldId={world.id} setup={setup} playback={null} label={`Setup ${i + 1} preview`} height={150} />
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">Setup {String.fromCharCode(65 + i)}</h3>
                  <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                    {world.controls.map((c) => (
                      <div key={c} className="contents">
                        <dt className="text-muted">{CONTROLS[c].label}</dt>
                        <dd className="font-medium tabular-nums">{formatControlValue(c, setup[c])}</dd>
                      </div>
                    ))}
                  </dl>
                  <label htmlFor={`${id}-p${i}`} className="mt-3 block text-sm font-medium">
                    <span className="sr-only">Setup {String.fromCharCode(65 + i)}: </span>Your predicted {output.label.toLowerCase()} ({output.unit})
                  </label>
                  <input
                    id={`${id}-p${i}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={values[i]}
                    onChange={(e) => setValues((v) => v.map((x, j) => (j === i ? e.target.value : x)))}
                    aria-invalid={values[i] !== "" && parsed[i] === null}
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2 text-base tabular-nums sm:w-40"
                  />
                  {values[i] !== "" && parsed[i] === null && <p className="mt-1 text-sm text-muted">Enter a positive number.</p>}
                </div>
              </div>
            </li>
          ))}
        </ol>

        <div>
          <label htmlFor={`${id}-statement`} className="block text-sm font-medium">
            Describe the broken law in your own words
          </label>
          <textarea
            id={`${id}-statement`}
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="What is different about this world, and how does it change the result?"
            className="mt-1 w-full rounded-xl border border-border bg-bg px-3 py-2.5 text-base placeholder:text-muted/80"
          />
        </div>

        <button
          type="submit"
          disabled={!complete}
          className="min-h-14 w-full rounded-xl bg-accent px-6 text-lg font-semibold text-accent-ink shadow-sm transition hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          Submit predictions
        </button>
        {!complete && <p className="text-center text-sm text-muted">Enter a prediction for all three setups.</p>}
      </form>
    </section>
  );
}
