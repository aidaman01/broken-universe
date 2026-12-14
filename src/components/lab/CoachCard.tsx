"use client";

import type { Nudge } from "@/lib/session/types";

export function CoachCard({ nudge, onDismiss, silent }: { nudge: Nudge | null; onDismiss: () => void; silent?: boolean }) {
  return (
    <section
      aria-labelledby="coach-title"
      className={`rounded-2xl border p-5 transition-colors ${nudge && !silent ? "border-accent/50 bg-accent-soft" : "border-border bg-surface"}`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink" aria-hidden="true">
          <svg viewBox="0 0 20 20" className="h-5 w-5">
            <path
              d="M10 3a6 6 0 0 0-6 6c0 1.9.9 3.6 2.3 4.7V16a1 1 0 0 0 1 1h5.4a1 1 0 0 0 1-1v-2.3A6 6 0 0 0 10 3Zm-1.5 15.5h3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="coach-title" className="text-sm font-semibold">
            Lab coach
          </h2>
          <div aria-live="polite" className="mt-1">
            {silent ? (
              <p className="text-sm text-muted">The coach stays quiet during the final test.</p>
            ) : nudge ? (
              <p className="text-base leading-relaxed">{nudge.text}</p>
            ) : (
              <p className="text-sm text-muted">I watch how you investigate, not what you find. I&apos;ll ask a question when I spot a gap in your method.</p>
            )}
          </div>
          {nudge && !silent && (
            <button
              type="button"
              onClick={onDismiss}
              className="mt-3 rounded-lg px-2 py-1 text-sm font-medium text-accent hover:bg-surface/70 focus-visible:bg-surface/70"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
