import { describe, expect, it } from "vitest";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { createSession, sessionLaw } from "@/lib/session/create";
import { createJudgeSession } from "@/lib/session/judge";
import { sessionReducer, type SessionAction } from "@/lib/session/reducer";
import type { Session } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { primaryValue } from "@/lib/sim/evaluate";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";
import { buildThinking, runList, whenLabel } from "@/lib/thinking";

const world = getWorld("drop-tower");
const apply = (s: Session, action: SessionAction) => sessionReducer(s, action);
const lastSetup = (s: Session) => s.runs.at(-1)?.setup ?? DEFAULT_SETUP;
const run = (s: Session, change: Partial<Setup>) => apply(s, { type: "run", setup: { ...lastSetup(s), ...change }, timestamp: 0 });
const claim = (s: Session, text: string) => apply(s, { type: "submitHypothesis", text, parsed: fallbackParse(text, world), source: "rules" });
const finish = (s: Session, statement: string) => {
  const t = apply(s, { type: "startFinalTest" });
  const predictions = t.finalTest!.setups.map((setup) => primaryValue(world, setup, sessionLaw(t)));
  return apply(t, { type: "submitFinalTest", predictions, statement });
};

describe("how your thinking changed", () => {
  it("tells the judge-mode story: claim, the coach's evidence, the final statement", () => {
    let s = createJudgeSession(0);
    s = run(s, { mass: 3, height: 25 });
    s = claim(s, "Heavier balls fall faster");
    s = run(s, { mass: 1, height: 5 });
    s = run(s, { height: 25 });
    s = run(s, { height: 50 });
    s = finish(s, "Gravity is weaker higher up.");

    const t = buildThinking(s);
    expect(t.events.map((e) => e.kind)).toEqual(["claim", "flag", "final"]);
    expect(t.events[0]).toMatchObject({ kind: "claim", afterRun: 4, text: "Heavier balls fall faster", change: "first", runsAfterFlag: null });
    expect(t.events[1]).toMatchObject({ kind: "flag", afterRun: 4, runs: [1, 2] });
    expect(t.events[2]).toMatchObject({ kind: "final", correct: 3, passed: true, statement: "Gravity is weaker higher up." });
    expect(t.changes).toBe(0);
    expect(t.summary).toBe("The coach pointed to runs that didn't fit your claim, and you kept it to the end.");
  });

  it("marks a claim changed after the coach pointed to evidence, and how many runs later", () => {
    let s = createJudgeSession(0);
    s = run(s, { mass: 3, height: 25 });
    s = claim(s, "Heavier balls fall faster"); // flagged after run 4
    s = run(s, { mass: 1, height: 5 });
    s = run(s, { height: 50 });
    s = claim(s, "Higher drops take longer"); // after run 6
    s = run(s, { height: 25 });
    s = finish(s, "");

    const t = buildThinking(s);
    expect(t.events.map((e) => e.kind)).toEqual(["claim", "flag", "claim", "final"]);
    expect(t.events[2]).toMatchObject({ kind: "claim", afterRun: 6, change: "changed", runsAfterFlag: 2 });
    expect(t.changes).toBe(1);
    expect(t.summary).toBe("You changed your claim once, including after the coach pointed to evidence against it.");
  });

  it("tells a repeated claim apart from a change, ignoring case and spacing", () => {
    let s = createSession("drop-tower", { seed: 3, now: 0 });
    s = claim(s, "Higher drops take longer");
    s = run(s, { height: 10 });
    s = claim(s, "higher  drops take LONGER ");
    s = run(s, { height: 20 });
    s = claim(s, "Mass makes no difference");
    const claims = buildThinking(s).events.filter((e) => e.kind === "claim");
    expect(claims.map((e) => e.kind === "claim" && e.change)).toEqual(["first", "same", "changed"]);
    expect(claims[0]).toMatchObject({ afterRun: 0 });
    expect(buildThinking(s).summary).toBe("You changed your claim once.");
  });

  it("has nothing to show for a session without claims, and no final event before the test", () => {
    const t = buildThinking(createSession("ramp", { seed: 1, now: 0 }));
    expect(t.events).toEqual([]);
    expect(t.summary).toBe("You kept the same claim the whole way through.");
  });

  it("words run numbers and timing plainly", () => {
    expect(whenLabel(0)).toBe("Before your first run");
    expect(whenLabel(4)).toBe("After run 4");
    expect(runList([3])).toBe("run 3");
    expect(runList([1, 2])).toBe("runs 1 and 2");
    expect(runList([1, 2, 5])).toBe("runs 1, 2 and 5");
    expect(runList([])).toBe("your runs");
  });
});
