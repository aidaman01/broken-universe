import { describe, expect, it } from "vitest";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { computeSkills } from "@/lib/scoring";
import { sessionLaw } from "@/lib/session/create";
import { JUDGE_EXAMPLE_SETUPS, JUDGE_SEED, createJudgeSession } from "@/lib/session/judge";
import { canStartFinalTest, sessionReducer, type SessionAction } from "@/lib/session/reducer";
import type { Session } from "@/lib/session/types";
import { primaryValue } from "@/lib/sim/evaluate";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import { buildThinking } from "@/lib/thinking";

const world = getWorld("drop-tower");
const apply = (s: Session, action: SessionAction) => sessionReducer(s, action);
const lastSetup = (s: Session) => s.runs.at(-1)!.setup;
const run = (s: Session, change: Partial<Setup>) => apply(s, { type: "run", setup: { ...lastSetup(s), ...change }, timestamp: 0 });
const claim = (s: Session, text: string) => apply(s, { type: "submitHypothesis", text, parsed: fallbackParse(text, world), source: "rules" });

describe("judge mode session", () => {
  it("is the same every time: D1 with L = 20 m, 3 example runs, runs 1 and 2 within 1%", () => {
    const a = createJudgeSession(0);
    expect(a).toEqual(createJudgeSession(0));
    expect(a.seed).toBe(JUDGE_SEED);
    expect(a.mode).toBe("judge");
    expect(a.lawId).toBe("D1");
    expect(a.lawParams).toEqual({ L: 20 });
    expect(a.runs.map((r) => r.setup)).toEqual(JUDGE_EXAMPLE_SETUPS);
    expect(a.runs.every((r) => r.example)).toBe(true);
    const [t1, t2] = a.runs.map((r) => r.outputs.fallTime!);
    expect(Math.abs(t1! - t2!) / t1!).toBeLessThan(0.01);
  });

  it("end to end: the judge script hits every beat of the demo", () => {
    let s = createJudgeSession(0);
    expect(canStartFinalTest(s)).toBe(false);

    // Tour step 1: change the mass AND the height by at least 10 m, then Run → MULTI_CHANGE.
    s = run(s, { mass: 3, height: 25 });
    expect(s.activeNudge?.id).toBe("MULTI_CHANGE");
    expect(s.activeNudge?.runs).toEqual([3, 4]);

    // Tour step 2: "Heavier balls fall faster" → CLAIM_CONTRADICTED citing runs 1 and 2.
    s = claim(s, "Heavier balls fall faster");
    expect(s.hypotheses.at(-1)?.parsed).toMatchObject({ variable: "mass", outcome: "fallTime", relation: "negative", testable: true });
    expect(s.activeNudge?.id).toBe("CLAIM_CONTRADICTED");
    expect(s.activeNudge?.runs).toEqual([1, 2]);
    expect(s.activeNudge?.text).toMatch(/\b1\b/);
    expect(s.activeNudge?.text).toMatch(/\b2\b/);

    // Tour step 3: mass 1 kg, heights 5, 25 and 50 m. The final test unlocks after 3 of the student's runs.
    s = run(s, { mass: 1, height: 5 });
    s = run(s, { height: 25 });
    expect(canStartFinalTest(s)).toBe(true);
    s = run(s, { height: 50 });

    // Tour step 4: update the claim to match the graph. The new claim fits the log, so the coach doesn't flag it.
    s = claim(s, "Higher drops take longer");
    expect(s.hypotheses.at(-1)?.parsed).toMatchObject({ variable: "height", relation: "positive", testable: true });
    expect(s.activeNudge?.id).not.toBe("CLAIM_CONTRADICTED");

    // Then the final test, answered with the hidden law, passes.
    s = apply(s, { type: "startFinalTest" });
    expect(s.phase).toBe("finalTest");
    const predictions = s.finalTest!.setups.map((setup) => primaryValue(world, setup, sessionLaw(s)));
    s = apply(s, { type: "submitFinalTest", predictions, statement: "Gravity is weaker higher up." });
    expect(s.finalTest).toMatchObject({ correct: 3, passed: true });

    // The report shows all 4 skills, with full marks for using the evidence,
    expect(computeSkills(s).map((k) => k.id)).toEqual(["controlled", "repeated", "range", "evidence"]);
    expect(computeSkills(s).find((k) => k.id === "evidence")?.score).toBe(1);
    // and the timeline tells the change-of-mind story: claim, coach, revised claim, final test.
    const thinking = buildThinking(s);
    expect(thinking.events.map((e) => e.kind)).toEqual(["claim", "flag", "claim", "final"]);
    expect(thinking.events[2]).toMatchObject({ change: "changed", afterRun: 7, runsAfterFlag: 3 });
    expect(thinking.summary).toBe("You changed your claim once, including after the coach pointed to evidence against it.");
  });

  it("predicting with normal physics fails the judge final test", () => {
    let s = createJudgeSession(0);
    s = claim(run(run(run(s, { height: 5 }), { height: 25 }), { height: 50 }), "Higher drops take longer");
    s = apply(s, { type: "startFinalTest" });
    const predictions = s.finalTest!.setups.map((setup) => primaryValue(world, setup, null));
    s = apply(s, { type: "submitFinalTest", predictions, statement: "" });
    expect(s.finalTest!.passed).toBe(false);
  });
});
