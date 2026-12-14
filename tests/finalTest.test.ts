import { describe, expect, it } from "vitest";
import { sameSetup } from "@/lib/coach/detectors";
import { MIN_SEPARATION, generateFinalTest, isCorrect, scoreFinalTest } from "@/lib/finalTest";
import { LAWS, activeLaw } from "@/lib/laws/registry";
import { deriveRng } from "@/lib/rng";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { primaryValue } from "@/lib/sim/evaluate";
import type { Setup } from "@/lib/sim/types";
import { getWorld } from "@/lib/sim/worlds";

const SEEDS = Array.from({ length: 50 }, (_, i) => 31 + i * 104729);

describe("scoring rule", () => {
  it("counts a prediction within 15% as correct", () => {
    expect(isCorrect(1.15, 1)).toBe(true);
    expect(isCorrect(0.85, 1)).toBe(true);
    expect(isCorrect(1.16, 1)).toBe(false);
    expect(isCorrect(null, 1)).toBe(false);
    expect(isCorrect(Number.NaN, 1)).toBe(false);
  });
});

describe.each(LAWS.map((l) => [l.id, l] as const))("final test for %s across 50 seeds", (_id, law) => {
  const world = getWorld(law.worldId);

  it("finds 3 valid unseen setups, 2+ separated by 25%; hidden-law predictions pass and normal physics fails", () => {
    for (const seed of SEEDS) {
      const active = activeLaw(law.id, law.sampleParams(deriveRng(seed, "law")));
      // A small log the setups must avoid.
      const logged: Setup[] = [DEFAULT_SETUP, { ...DEFAULT_SETUP, mass: 5 }, { ...DEFAULT_SETUP, height: 50, length: 3 }];
      const setups = generateFinalTest(world, active, seed, logged);
      expect(setups).toHaveLength(3);

      const hidden = setups.map((s) => primaryValue(world, s, active));
      const normal = setups.map((s) => primaryValue(world, s, null));
      expect(hidden.every((v) => v !== null && v > 0)).toBe(true);
      expect(normal.every((v) => v !== null && v > 0)).toBe(true);
      for (const s of setups) expect(logged.some((l) => sameSetup(world, l, s))).toBe(false);
      expect(new Set(setups.map((s) => JSON.stringify(s))).size).toBe(3);

      const separated = setups.filter((_, i) => Math.abs(normal[i]! - hidden[i]!) / hidden[i]! >= MIN_SEPARATION);
      expect(separated.length).toBeGreaterThanOrEqual(2);

      if (law.specialParam) {
        const special = active!.params[law.specialParam];
        expect(setups.some((s) => s[law.relevantControl] === special)).toBe(true);
        expect(setups.some((s) => s[law.relevantControl] !== special)).toBe(true);
      }

      const fromHidden = scoreFinalTest(world, active, setups, hidden);
      expect(fromHidden.correct).toBe(3);
      expect(fromHidden.passed).toBe(true);

      const fromNormal = scoreFinalTest(world, active, setups, normal);
      expect(fromNormal.correct).toBeLessThanOrEqual(1);
      expect(fromNormal.passed).toBe(false);
    }
  });

  it("is deterministic for a seed", () => {
    const active = activeLaw(law.id, law.sampleParams(deriveRng(7, "law")));
    expect(generateFinalTest(world, active, 7, [])).toEqual(generateFinalTest(world, active, 7, []));
  });
});
