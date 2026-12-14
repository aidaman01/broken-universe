import type { Hypothesis, ParsedHypothesis, Run } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import type { Setup } from "@/lib/sim/types";

let ts = 0;

/** A Drop Tower run with a given setup change and fall time. */
export function run(number: number, change: Partial<Setup>, fallTime: number, example = false): Run {
  return {
    number,
    setup: { ...DEFAULT_SETUP, ...change },
    outputs: { fallTime, impactSpeed: 10 },
    valid: true,
    timestamp: ts++,
    example,
  };
}

export function hyp(parsed: Partial<ParsedHypothesis>, submittedAtRun = 0, seq = 1): Hypothesis {
  return {
    text: "claim",
    parsed: { variable: null, outcome: "fallTime", relation: "unclear", testable: true, reason: "r", ...parsed },
    submittedAtRun,
    seq,
    source: "rules",
  };
}
