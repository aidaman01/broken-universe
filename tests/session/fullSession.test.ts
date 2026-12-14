import { describe, expect, it } from "vitest";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { computeSkills } from "@/lib/scoring";
import { createSession, sessionLaw } from "@/lib/session/create";
import { canStartFinalTest, sessionReducer, type SessionAction } from "@/lib/session/reducer";
import type { Session } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { primaryValue } from "@/lib/sim/evaluate";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";

const apply = (s: Session, ...actions: SessionAction[]) => actions.reduce(sessionReducer, s);
const runAt = (setup: Partial<Setup>): SessionAction => ({ type: "run", setup: { ...DEFAULT_SETUP, ...setup }, timestamp: 0 });

describe("a full session, start to report (normal mode)", () => {
  for (const worldId of ["drop-tower", "pendulum"] as const) {
    it(`${worldId}: experiment, claim, final test, report`, () => {
      const world = getWorld(worldId);
      let s = createSession(worldId, { seed: 2024, now: 0 });
      s = apply(s, runAt({}), runAt({ mass: 2 }), runAt({ mass: 3 }), runAt({ mass: 4 }));
      expect(canStartFinalTest(s)).toBe(false); // 4 runs, no claim

      const claim = worldId === "drop-tower" ? "Heavier balls fall faster" : "Heavier pendulums swing faster";
      s = apply(s, { type: "submitHypothesis", text: claim, parsed: fallbackParse(claim, world), source: "rules" });
      expect(canStartFinalTest(s)).toBe(false); // still 4 runs
      s = apply(s, runAt({ mass: 5 }));
      expect(canStartFinalTest(s)).toBe(true);

      // Runs are refused during the final test, and the coach goes quiet.
      s = apply(s, { type: "startFinalTest" });
      expect(s.phase).toBe("finalTest");
      expect(s.activeNudge).toBeNull();
      expect(s.finalTest?.setups).toHaveLength(3);
      expect(apply(s, runAt({})).runs).toHaveLength(5);

      const predictions = s.finalTest!.setups.map((setup) => primaryValue(world, setup, sessionLaw(s)));
      s = apply(s, { type: "submitFinalTest", predictions, statement: "Something about mass." });
      expect(s.phase).toBe("report");
      expect(s.finalTest).toMatchObject({ correct: 3, passed: true, statement: "Something about mass." });

      const skills = computeSkills(s);
      expect(skills.length).toBeGreaterThanOrEqual(3);
      expect(skills.every((k) => k.sentence.length > 0)).toBe(true);
    });
  }

  it("normal-physics predictions fail the final test of every broken-law session", () => {
    const world = getWorld("drop-tower");
    let checked = 0;
    for (let seed = 90; seed < 110; seed++) {
      let s = createSession("drop-tower", { seed, now: 0 });
      if (s.lawId === "C0") continue; // The control world is the one place normal physics should pass.
      s = apply(s, runAt({}), runAt({ height: 20 }), runAt({ height: 30 }), runAt({ height: 40 }), runAt({ height: 50 }));
      s = apply(s, { type: "submitHypothesis", text: "Higher drops take longer", parsed: fallbackParse("Higher drops take longer", world), source: "rules" });
      s = apply(s, { type: "startFinalTest" });
      const predictions = s.finalTest!.setups.map((setup) => primaryValue(world, setup, null));
      s = apply(s, { type: "submitFinalTest", predictions, statement: "" });
      expect(s.finalTest!.passed).toBe(false);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });
});
