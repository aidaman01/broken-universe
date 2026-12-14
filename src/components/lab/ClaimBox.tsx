"use client";

import { useId, useState } from "react";
import { claimReading } from "@/lib/coach/describe";
import type { Hypothesis } from "@/lib/session/types";

type Props = {
  hypotheses: Hypothesis[];
  onSubmit: (text: string) => Promise<void>;
  disabled?: boolean;
  placeholder: string;
};

export function ClaimBox({ hypotheses, onSubmit, disabled, placeholder }: Props) {
  const id = useId();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const active = hypotheses.at(-1);
  const earlier = hypotheses.slice(0, -1).reverse();

  const submit = async () => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      await onSubmit(trimmed);
      setText("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor={id} className="text-sm text-muted">
          What do you think is going on? Write one testable sentence.
        </label>
        <textarea
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          maxLength={300}
          rows={2}
          disabled={disabled || busy}
          placeholder={placeholder}
          className="mt-2 w-full resize-y rounded-xl border border-border bg-bg px-3 py-2.5 text-base placeholder:text-muted/80 disabled:opacity-60"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-muted tabular-nums">{text.length}/300</span>
          <button
            type="submit"
            disabled={disabled || busy || !text.trim()}
            className="min-h-11 rounded-xl border border-accent px-4 text-sm font-semibold text-accent transition hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? "Reading your claim…" : active ? "Update claim" : "Submit claim"}
          </button>
        </div>
      </form>

      {active && (
        <div className="mt-4 rounded-xl bg-surface-2 p-4" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your claim after run {active.submittedAtRun}</p>
          <p className="mt-1 font-medium">&ldquo;{active.text}&rdquo;</p>
          <p className="mt-2 text-sm">{claimReading(active.parsed)}</p>
          <p className="mt-1 text-sm">
            Testable:{" "}
            <span className={active.parsed.testable ? "font-semibold text-accent" : "font-semibold"}>{active.parsed.testable ? "yes" : "not yet"}</span>
          </p>
          {!active.parsed.testable && (
            <p className="mt-2 text-sm text-muted">
              {active.parsed.reason} How could you test that with the controls you have?
            </p>
          )}
        </div>
      )}

      {earlier.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted">Earlier claims ({earlier.length})</summary>
          <ul className="mt-2 space-y-1 text-muted">
            {earlier.map((h) => (
              <li key={h.seq}>
                After run {h.submittedAtRun}: &ldquo;{h.text}&rdquo;
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
