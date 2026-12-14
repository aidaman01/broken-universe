import { describe, expect, it } from "vitest";
import { LAWS, D1, D2, D3, P1, P2, activeLaw, lawsForWorld, pickLaw } from "@/lib/laws/registry";
import { createRng, deriveRng } from "@/lib/rng";
import { CONTROLS, DEFAULT_SETUP, isNumericControl } from "@/lib/sim/controls";
import { primaryValue, separation } from "@/lib/sim/evaluate";
import type { ControlId, Law, Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";

const SEEDS = Array.from({ length: 50 }, (_, i) => 1000 + i * 7919);

/** Candidate values per control: the ends and middle of numeric ranges, every option of categorical ones. */
function valuesFor(id: ControlId): (number | string)[] {
  const def = CONTROLS[id];
  if (def.kind === "categorical") return [...def.options];
  const mid = (def.min + def.max) / 2;
  return [def.min, (def.min + mid) / 2, mid, (mid + def.max) / 2, def.max];
}

/** Grid over the controls that can matter. Decoys stay at defaults: the decoy test proves they do nothing. */
function gridSetups(law: Law): Setup[] {
  const world = getWorld(law.worldId);
  let setups: Setup[] = [DEFAULT_SETUP];
  for (const id of world.controls.filter((c) => !law.decoys.includes(c))) {
    setups = setups.flatMap((s) => valuesFor(id).map((v) => ({ ...s, [id]: v }) as Setup));
  }
  return setups;
}

function randomSetup(law: Law, seed: number): Setup {
  const rng = deriveRng(seed, "setup");
  const world = getWorld(law.worldId);
  const setup: Setup = { ...DEFAULT_SETUP };
  for (const id of world.controls) {
    const def = CONTROLS[id];
    if (def.kind === "numeric") Object.assign(setup, { [id]: rng.uniform(def.min, def.max) });
    else Object.assign(setup, { [id]: rng.pick(def.options) });
  }
  return setup;
}

describe("law registry", () => {
  it("has D1–D3 for Drop Tower and P1–P2 for Pendulum", () => {
    expect(lawsForWorld("drop-tower").map((l) => l.id)).toEqual(["D1", "D2", "D3"]);
    expect(lawsForWorld("pendulum").map((l) => l.id)).toEqual(["P1", "P2"]);
  });

  it("samples constants in the specified ranges", () => {
    for (const seed of SEEDS) {
      const rng = createRng(seed);
      const L = D1.sampleParams(rng).L as number;
      expect(L).toBeGreaterThanOrEqual(10);
      expect(L).toBeLessThan(30);
      const p = D2.sampleParams(rng).p as number;
      expect(p).toBeGreaterThanOrEqual(0.4);
      expect(p).toBeLessThan(0.6);
      const d3 = D3.sampleParams(rng);
      expect(["red", "blue", "green"]).toContain(d3.colour);
      expect(d3.k as number).toBeGreaterThanOrEqual(1.8);
      expect(d3.k as number).toBeLessThan(2.5);
    }
  });

  it("picks each Drop Tower law across seeds", () => {
    const picked = new Set(SEEDS.map((s) => pickLaw("drop-tower", createRng(s)).lawId));
    expect(picked).toEqual(new Set(["D1", "D2", "D3"]));
  });

  it("writes reveal text with the constants filled in", () => {
    expect(D1.revealText({ L: 20 })).toBe("Gravity gets weaker the higher you go: g = 9.8 / (1 + height / 20 m).");
    expect(D2.revealText({ p: 0.5 })).toBe("Heavier balls feel stronger gravity: g = 9.8 × mass^0.5.");
    expect(D3.revealText({ colour: "blue", k: 2.04 })).toBe("Blue balls feel 2× stronger gravity.");
    expect(P1.revealText({ p: 0.456 })).toBe("Heavier pendulums swing faster: g = 9.8 × mass^0.46.");
    expect(P2.revealText({})).toBe("The period grows in proportion to length, not its square root.");
  });

  it("never lists the relevant control as a decoy", () => {
    for (const law of LAWS) expect(law.decoys).not.toContain(law.relevantControl);
  });
});

describe.each(LAWS.map((l) => [l.id, l] as const))("law %s across 50 seeds", (_id, law) => {
  const world = getWorld(law.worldId);

  it("decoy controls change the noiseless primary output by less than 1%", () => {
    for (const seed of SEEDS) {
      const active = activeLaw(law.id, law.sampleParams(deriveRng(seed, "law")));
      const base = randomSetup(law, seed);
      const baseValue = primaryValue(world, base, active)!;
      expect(baseValue).not.toBeNull();
      for (const decoy of law.decoys) {
        for (const value of valuesFor(decoy)) {
          const changed = primaryValue(world, { ...base, [decoy]: value } as Setup, active)!;
          expect(Math.abs(changed - baseValue) / baseValue).toBeLessThan(0.01);
        }
      }
    }
  });

  it("the relevant control changes the result", () => {
    for (const seed of SEEDS.slice(0, 10)) {
      const active = activeLaw(law.id, law.sampleParams(deriveRng(seed, "law")));
      const id = law.relevantControl;
      const values = isNumericControl(id) ? [CONTROLS[id].min, CONTROLS[id].max] : valuesFor(id);
      // Compare the hidden-law effect with normal physics at each value: the ratio must vary.
      const ratios = values.map((v) => {
        const s = { ...DEFAULT_SETUP, [id]: v } as Setup;
        return primaryValue(world, s, active)! / primaryValue(world, s, null)!;
      });
      expect(Math.max(...ratios) - Math.min(...ratios)).toBeGreaterThan(0.1);
    }
  });

  it("at least 2 setups separate normal physics from the hidden law by 25% or more", () => {
    const grid = gridSetups(law);
    const normals = grid.map((s) => primaryValue(world, s, null));
    // Laws without random constants are the same for every seed, so one seed is enough.
    const seeds = Object.keys(law.sampleParams(createRng(0))).length === 0 ? SEEDS.slice(0, 1) : SEEDS;
    for (const seed of seeds) {
      const params = law.sampleParams(deriveRng(seed, "law"));
      const active = activeLaw(law.id, params);
      const separated = grid.filter((s, i) => {
        const hidden = primaryValue(world, s, active);
        const normal = normals[i];
        return hidden !== null && normal !== null && normal !== undefined && Math.abs(normal - hidden) / hidden >= 0.25;
      });
      // Distinct in the relevant control or in a non-decoy control, so they are genuinely different setups.
      const distinct = new Set(
        separated.map((s) => world.controls.filter((c) => !law.decoys.includes(c)).map((c) => s[c]).join("|")),
      );
      expect(distinct.size).toBeGreaterThanOrEqual(2);
      if (law.specialParam) {
        const special = params[law.specialParam];
        expect(separated.some((s) => s[law.relevantControl] === special)).toBe(true);
      }
    }
  });
});

describe("weakest constants still separate by 25% or more", () => {
  const cases: [Law, Record<string, number | string>, Partial<Setup>[]][] = [
    [D1, { L: 30 }, [{ height: 50 }, { height: 40 }]],
    [D2, { p: 0.4 }, [{ mass: 5, height: 10 }, { mass: 5, height: 40 }]],
    [D3, { colour: "green", k: 1.8 }, [{ colour: "green", height: 10 }, { colour: "green", height: 40 }]],
    [P1, { p: 0.4 }, [{ mass: 5, length: 1 }, { mass: 5, length: 2.5 }]],
    [P2, {}, [{ length: 0.2 }, { length: 3 }]],
  ];
  it.each(cases.map((c) => [c[0].id, ...c] as const))("%s", (_id, law, params, setups) => {
    const world = getWorld(law.worldId);
    for (const s of setups) {
      expect(separation(world, { ...DEFAULT_SETUP, ...s }, activeLaw(law.id, params))!).toBeGreaterThanOrEqual(0.25);
    }
  });
});
