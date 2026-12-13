import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { G0 } from "@/lib/sim/types";
import { dropTower } from "@/lib/sim/worlds/dropTower";

const within = (actual: number, expected: number, tolerance: number) =>
  Math.abs(actual - expected) / expected < tolerance;

describe("Drop Tower, normal physics", () => {
  it.each([1, 5, 10, 25, 50])("fall time from %i m matches sqrt(2h/g0) within 1%%", (height) => {
    const result = dropTower.simulate({ ...DEFAULT_SETUP, height }, null);
    expect(result.valid).toBe(true);
    const expected = Math.sqrt((2 * height) / G0);
    expect(within(result.outputs.fallTime!, expected, 0.01)).toBe(true);
    // Much tighter in practice; keep an eye on integrator accuracy.
    expect(within(result.outputs.fallTime!, expected, 0.001)).toBe(true);
  });

  it("impact speed matches sqrt(2 g0 h)", () => {
    const result = dropTower.simulate({ ...DEFAULT_SETUP, height: 20 }, null);
    expect(within(result.outputs.impactSpeed!, Math.sqrt(2 * G0 * 20), 0.001)).toBe(true);
  });

  it("only height matters: mass, colour and size do nothing", () => {
    const base = dropTower.simulate(DEFAULT_SETUP, null).outputs.fallTime!;
    for (const change of [{ mass: 5 }, { colour: "green" as const }, { size: "large" as const }]) {
      const t = dropTower.simulate({ ...DEFAULT_SETUP, ...change }, null).outputs.fallTime!;
      expect(t).toBe(base);
    }
  });

  it("returns a trajectory that starts at the top and ends on the ground", () => {
    const { trajectory } = dropTower.simulate({ ...DEFAULT_SETUP, height: 30 }, null);
    expect(trajectory[0]).toEqual({ t: 0, x: 30 });
    expect(trajectory.at(-1)!.x).toBeCloseTo(0, 6);
    expect(trajectory.length).toBeGreaterThan(100);
    expect(trajectory.length).toBeLessThan(400);
  });

  it("adds about ±2% measurement noise when given an rng", () => {
    const clean = dropTower.simulate(DEFAULT_SETUP, null).outputs.fallTime!;
    const rng = createRng(99);
    const ratios = Array.from({ length: 2000 }, () => dropTower.simulate(DEFAULT_SETUP, null, rng).outputs.fallTime! / clean - 1);
    const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    const sd = Math.sqrt(ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / ratios.length);
    expect(Math.abs(mean)).toBeLessThan(0.002);
    expect(sd).toBeGreaterThan(0.008);
    expect(sd).toBeLessThan(0.012);
    expect(new Set(ratios.slice(0, 10)).size).toBe(10);
  });
});
