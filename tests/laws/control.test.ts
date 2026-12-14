import { describe, expect, it } from "vitest";
import { describeClaim } from "@/lib/coach/describe";
import { fallbackParse } from "@/lib/coach/fallbackParser";
import { generateFinalTest, scoreFinalTest } from "@/lib/finalTest";
import { C0, CONTROL_CHANCE, activeLaw, getLaw, pickLaw, pickSessionLaw } from "@/lib/laws/registry";
import { deriveRng } from "@/lib/rng";
import { createSession } from "@/lib/session/create";
import { canStartFinalTest, sessionReducer, type SessionAction } from "@/lib/session/reducer";
import type { Session } from "@/lib/session/types";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { primaryValue } from "@/lib/sim/evaluate";
import type { Setup, WorldId } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";

const WORLDS: WorldId[] = ["drop-tower", "pendulum", "ramp"];
const apply = (s: Session, ...actions: SessionAction[]) => actions.reduce(sessionReducer, s);

/** The first seed whose fresh session is the control world. */
function controlSeed(worldId: WorldId): number {
  for (let seed = 1; seed < 10_000; seed++) if (createSession(worldId, { seed, now: 0 }).lawId === "C0") return seed;
  throw new Error("No control seed found");
}

describe("control world C0", () => {
  it("is normal physics with a plain reveal", () => {
    expect(getLaw("C0")).toBe(C0);
    expect(C0.relevantControl).toBeNull();
    expect(C0.gravity).toBeUndefined();
    expect(C0.friction).toBeUndefined();
    expect(C0.revealText({})).toBe("Nothing was broken. This world follows normal physics.");
    const active = activeLaw("C0", {});
    for (const worldId of WORLDS) {
      const world = getWorld(worldId);
      const setup = { ...DEFAULT_SETUP, mass: 3, height: 25, length: 2, releaseAngle: 40, rampAngle: 35, colour: "green" as const };
      expect(world.simulate(setup, active).outputs).toEqual(world.simulate(setup, null).outputs);
    }
  });

  it("is picked for about 1 session in 10, in every world, on its own random stream", () => {
    const N = 6000;
    for (const worldId of WORLDS) {
      let control = 0;
      for (let seed = 0; seed < N; seed++) {
        const picked = pickSessionLaw(worldId, deriveRng(seed, "law"), deriveRng(seed, "control"));
        if (picked.lawId === "C0") control++;
        // When it is not C0, the seed picks exactly the broken law it always did.
        else expect(picked).toEqual(pickLaw(worldId, deriveRng(seed, "law")));
      }
      expect(control / N).toBeGreaterThan(CONTROL_CHANCE - 0.02);
      expect(control / N).toBeLessThan(CONTROL_CHANCE + 0.02);
    }
  });

  it("still picks every broken law of a world", () => {
    const ids = new Set(Array.from({ length: 200 }, (_, seed) => createSession("ramp", { seed, now: 0 }).lawId));
    expect(ids).toEqual(new Set(["R1", "R2", "R3", "C0"]));
  });

  it.each(WORLDS)("%s: the final test has 3 varied, unseen, valid setups and normal-physics predictions pass", (worldId) => {
    const world = getWorld(worldId);
    const active = activeLaw("C0", {});
    const logged: Setup[] = [DEFAULT_SETUP, { ...DEFAULT_SETUP, mass: 5 }];
    for (let seed = 1; seed <= 30; seed++) {
      const setups = generateFinalTest(world, active, seed, logged);
      expect(setups).toHaveLength(3);
      expect(new Set(setups.map((s) => JSON.stringify(s))).size).toBe(3);
      const normal = setups.map((s) => primaryValue(world, s, null));
      expect(normal.every((v) => v !== null && v > 0)).toBe(true);
      const score = scoreFinalTest(world, active, setups, normal);
      expect(score.correct).toBe(3);
      expect(score.passed).toBe(true);
      // Guessing a "broken" law (here: everything 30% off) fails.
      expect(scoreFinalTest(world, active, setups, normal.map((v) => v! * 1.3)).passed).toBe(false);
    }
  });

  it.each([
    "Nothing is broken",
    "Nothing changed, it is normal physics",
    "Everything works normally",
    "It's the same as on Earth",
    "No law was broken",
  ])("reads '%s' as a testable normal-physics claim", (text) => {
    const parsed = fallbackParse(text, getWorld("drop-tower"));
    expect(parsed).toMatchObject({ variable: null, relation: "none", testable: true });
    expect(describeClaim(parsed)).toBe("nothing here is different from normal physics");
  });

  it("does not read a named-control claim as a normal-physics claim", () => {
    expect(fallbackParse("Mass makes no difference, nothing else is broken", getWorld("drop-tower"))).toMatchObject({ variable: "mass", relation: "none" });
  });

  it("runs a full control session: claim 'nothing is broken', pass with normal physics", () => {
    const worldId = "pendulum" as const;
    const world = getWorld(worldId);
    let s = createSession(worldId, { seed: controlSeed(worldId), now: 0 });
    expect(s.lawId).toBe("C0");
    for (const length of [0.5, 1, 1.5, 2, 2.5]) s = apply(s, { type: "run", setup: { ...DEFAULT_SETUP, length }, timestamp: 0 });
    const claim = "Nothing is broken, this is normal physics";
    s = apply(s, { type: "submitHypothesis", text: claim, parsed: fallbackParse(claim, world), source: "rules" });
    expect(s.activeNudge?.id).not.toBe("CLAIM_CONTRADICTED");
    expect(canStartFinalTest(s)).toBe(true);
    s = apply(s, { type: "startFinalTest" });
    const predictions = s.finalTest!.setups.map((setup) => primaryValue(world, setup, null));
    s = apply(s, { type: "submitFinalTest", predictions, statement: claim });
    expect(s.phase).toBe("report");
    expect(s.finalTest!.passed).toBe(true);
    expect(s.finalTest!.correct).toBe(3);
  });

  it("keeps the measurement noise on control runs", () => {
    const s = createSession("drop-tower", { seed: controlSeed("drop-tower"), now: 0 });
    const a = apply(s, { type: "run", setup: DEFAULT_SETUP, timestamp: 0 }, { type: "run", setup: DEFAULT_SETUP, timestamp: 1 });
    expect(a.runs[0]!.outputs.fallTime).not.toBe(a.runs[1]!.outputs.fallTime);
  });
});
