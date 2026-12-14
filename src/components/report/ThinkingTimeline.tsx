import type { Session } from "@/lib/session/types";
import { buildThinking, runList, whenLabel, type ThinkingEvent } from "@/lib/thinking";

/**
 * The report's "How your thinking changed" card: claims, the coach pointing to evidence against a
 * claim, and the final test, in order. Each step carries a text label, so nothing relies on colour.
 */
export function ThinkingTimeline({ session }: { session: Session }) {
  const { events, summary } = buildThinking(session);
  if (events.length === 0) return null;
  return (
    <div>
      <p className="text-sm text-muted">{summary}</p>
      <ol className="mt-5">
        {events.map((event, i) => (
          <li key={event.kind === "final" ? "final" : event.seq} className="relative flex gap-4 pb-6 last:pb-0">
            {i < events.length - 1 && <span className="absolute top-7 bottom-0 left-[0.6875rem] w-0.5 -translate-x-px rounded-full bg-accent/35" aria-hidden="true" />}
            <Marker event={event} />
            <div className="min-w-0 flex-1 pt-0.5">
              <EventBody event={event} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Marker({ event }: { event: ThinkingEvent }) {
  const base = "relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full";
  if (event.kind === "flag") {
    return (
      <span className={`${base} border-2 border-accent bg-surface text-xs font-bold text-accent`} aria-hidden="true">
        ?
      </span>
    );
  }
  if (event.kind === "final") {
    return (
      <span className={`${base} ${event.passed ? "bg-accent text-accent-ink" : "border-2 border-border bg-surface-2 text-muted"}`} aria-hidden="true">
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5">
          {event.passed ? (
            <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          )}
        </svg>
      </span>
    );
  }
  return <span className={`${base} ${event.change === "changed" ? "bg-accent" : "border-2 border-accent bg-accent-soft"}`} aria-hidden="true" />;
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-wider text-muted">{children}</p>;
}

function EventBody({ event }: { event: ThinkingEvent }) {
  switch (event.kind) {
    case "claim":
      return (
        <>
          <Label>
            {whenLabel(event.afterRun)} ·{" "}
            {event.change === "first" ? "Your first claim" : event.change === "changed" ? "You changed your claim" : "You kept your claim"}
          </Label>
          <p className="mt-1 font-medium">&ldquo;{event.text}&rdquo;</p>
          {event.runsAfterFlag !== null && (
            <p className="mt-1 text-sm text-accent">
              {event.runsAfterFlag === 0
                ? "Straight after the coach pointed to the evidence."
                : `${event.runsAfterFlag} ${event.runsAfterFlag === 1 ? "run" : "runs"} after the coach pointed to the evidence.`}
            </p>
          )}
        </>
      );
    case "flag":
      return (
        <>
          <Label>
            {whenLabel(event.afterRun)} · The coach pointed to {runList(event.runs)}
          </Label>
          <p className="mt-1 text-sm">&ldquo;{event.text}&rdquo;</p>
        </>
      );
    case "final":
      return (
        <>
          <Label>
            Final test · {event.correct} of 3 · {event.passed ? "Passed" : "Not passed"}
          </Label>
          <p className="mt-1 text-sm">
            {event.statement ? (
              <>
                You described the law as <span className="font-medium">&ldquo;{event.statement}&rdquo;</span>
              </>
            ) : (
              "You didn't describe the law in words."
            )}
          </p>
        </>
      );
  }
}
