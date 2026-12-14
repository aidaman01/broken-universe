/**
 * "How your thinking changed": the story of a session as claims, the coach pointing to evidence
 * against a claim (CLAIM_CONTRADICTED), and the final test. Built only from what the session
 * already stores, so it adds no new tracking. Shown on the report, after the law is revealed.
 */
import type { Session } from "@/lib/session/types";

export type ThinkingEvent =
  | {
      kind: "claim";
      seq: number;
      afterRun: number;
      text: string;
      change: "first" | "changed" | "same";
      /** For a changed claim made after the coach pointed to evidence: how many runs later. */
      runsAfterFlag: number | null;
    }
  | { kind: "flag"; seq: number; afterRun: number; runs: number[]; text: string }
  | { kind: "final"; correct: number; passed: boolean; statement: string };

export type Thinking = { events: ThinkingEvent[]; changes: number; summary: string };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export function buildThinking(session: Session): Thinking {
  const flags = session.nudges.filter((n) => n.id === "CLAIM_CONTRADICTED");
  const raw = [
    ...session.hypotheses.map((h) => ({ seq: h.seq, claim: h })),
    ...flags.map((n) => ({ seq: n.seq, flag: n })),
  ].sort((a, b) => a.seq - b.seq);

  const events: ThinkingEvent[] = [];
  let lastClaim: string | null = null;
  let pendingFlagRun: number | null = null;
  let changes = 0;
  let changedAfterFlag = 0;

  for (const item of raw) {
    if ("flag" in item && item.flag) {
      const n = item.flag;
      // The coach may raise the same point again after later runs; show it once per claim.
      if (pendingFlagRun !== null) continue;
      events.push({ kind: "flag", seq: n.seq, afterRun: n.atRun, runs: n.runs, text: n.text });
      pendingFlagRun = n.atRun;
      continue;
    }
    if (!("claim" in item) || !item.claim) continue;
    const h = item.claim;
    const change = lastClaim === null ? "first" : norm(h.text) === lastClaim ? "same" : "changed";
    let runsAfterFlag: number | null = null;
    if (change === "changed") {
      changes++;
      if (pendingFlagRun !== null) {
        runsAfterFlag = Math.max(0, h.submittedAtRun - pendingFlagRun);
        changedAfterFlag++;
      }
    }
    // A new claim (or the same one resubmitted) starts afresh: the coach may flag it again.
    pendingFlagRun = null;
    events.push({ kind: "claim", seq: h.seq, afterRun: h.submittedAtRun, text: h.text, change, runsAfterFlag });
    lastClaim = norm(h.text);
  }

  const test = session.finalTest;
  if (test?.correct !== undefined && test.passed !== undefined) {
    events.push({ kind: "final", correct: test.correct, passed: test.passed, statement: test.statement ?? "" });
  }

  return { events, changes, summary: summarise(changes, flags.length, changedAfterFlag) };
}

function summarise(changes: number, flags: number, changedAfterFlag: number): string {
  const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);
  if (changes === 0) {
    return flags > 0
      ? "The coach pointed to runs that didn't fit your claim, and you kept it to the end."
      : "You kept the same claim the whole way through.";
  }
  if (changedAfterFlag > 0) return `You changed your claim ${times(changes)}, including after the coach pointed to evidence against it.`;
  return `You changed your claim ${times(changes)}.`;
}

/** "Before your first run" or "After run 4". */
export function whenLabel(afterRun: number): string {
  return afterRun === 0 ? "Before your first run" : `After run ${afterRun}`;
}

/** "runs 1 and 2", "runs 1, 2 and 5", "run 3". */
export function runList(runs: number[]): string {
  if (runs.length === 0) return "your runs";
  if (runs.length === 1) return `run ${runs[0]}`;
  return `runs ${runs.slice(0, -1).join(", ")} and ${runs.at(-1)}`;
}
