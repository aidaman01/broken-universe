import { describe, expect, it } from "vitest";
import { computeSkills, scoreControlledVariables, scoreRangeCovered, scoreRepeatedTrials, scoreUsedEvidence } from "@/lib/scoring";
import { createSession } from "@/lib/session/create";
import type { Nudge, Session } from "@/lib/session/types";
import { hyp, run } from "./coach/fixtures";

function session(patch: Partial<Session>): Session {
  return { ...createSession("drop-tower", { seed: 1, now: 0 }), ...patch };
}

const nudge = (id: Nudge["id"], atRun: number, seq: number): Nudge => ({ id, runs: [1, 2], controls: ["mass"], atRun, seq, text: "?", source: "template", trigger: "hypothesis" });

describe("skill scores", () => {
  it("controlled variables: share of consecutive pairs that changed exactly one control, repeats excluded", () => {
    const s = session({
      runs: [run(1, {}, 1), run(2, { height: 20 }, 2), run(3, { height: 20 }, 2), run(4, { height: 30, mass: 2 }, 2.5), run(5, { height: 40, mass: 2 }, 3)],
    });
    // Pairs: 1→2 one change, 2→3 repeat (excluded), 3→4 two changes, 4→5 one change → 2 of 3.
    expect(scoreControlledVariables(s).score).toBeCloseTo(2 / 3);
  });

  it("ignores example runs", () => {
    const s = session({ runs: [run(1, {}, 1, true), run(2, { mass: 5, height: 30 }, 2, true), run(3, { mass: 5, height: 30 }, 2), run(4, { mass: 5, height: 40 }, 2)] });
    expect(scoreControlledVariables(s).score).toBe(1);
  });

  it("repeated trials: 0 → 0%, 1 → 50%, 2+ → 100%", () => {
    expect(scoreRepeatedTrials(session({ runs: [run(1, {}, 1), run(2, { height: 20 }, 2)] })).score).toBe(0);
    expect(scoreRepeatedTrials(session({ runs: [run(1, {}, 1), run(2, {}, 1)] })).score).toBe(0.5);
    expect(scoreRepeatedTrials(session({ runs: [run(1, {}, 1), run(2, {}, 1), run(3, {}, 1)] })).score).toBe(1);
  });

  it("range covered: average share of each varied numeric control's range", () => {
    // Height 1–50 fully covered (1.0); mass 0.5–2.75 is half of 0.5–5 (0.5) → 0.75.
    const s = session({ runs: [run(1, { height: 1, mass: 0.5 }, 1), run(2, { height: 50, mass: 2.75 }, 3)] });
    expect(scoreRangeCovered(s).score).toBeCloseTo(0.75);
  });

  it("used evidence: not shown if never contradicted; 100% if the claim changed within 5 runs; 0% if not", () => {
    expect(scoreUsedEvidence(session({}))).toBeNull();
    const base = { hypotheses: [hyp({ variable: "mass", relation: "negative" }, 3, 1)], nudges: [nudge("CLAIM_CONTRADICTED", 3, 2)] };
    expect(scoreUsedEvidence(session(base))!.score).toBe(0);
    const revised = { ...base, hypotheses: [...base.hypotheses, { ...hyp({ variable: "height", relation: "positive" }, 6, 3), text: "Higher drops take longer" }] };
    expect(scoreUsedEvidence(session(revised))!.score).toBe(1);
    const late = { ...base, hypotheses: [...base.hypotheses, { ...hyp({ variable: "height", relation: "positive" }, 9, 3), text: "Higher drops take longer" }] };
    expect(scoreUsedEvidence(session(late))!.score).toBe(0);
  });

  it("each skill has one plain sentence", () => {
    const s = session({ runs: [run(1, {}, 1), run(2, { height: 20 }, 2)], hypotheses: [hyp({}, 2, 1)], nudges: [nudge("CLAIM_CONTRADICTED", 2, 2)] });
    const skills = computeSkills(s);
    expect(skills.map((k) => k.id)).toEqual(["controlled", "repeated", "range", "evidence"]);
    for (const k of skills) expect(k.sentence).toMatch(/^[A-Z].+\.$/);
  });
});
