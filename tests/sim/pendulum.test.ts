import { describe, expect, it } from "vitest";
import { createRng } from "@/lib/rng";
import { DEFAULT_SETUP } from "@/lib/sim/controls";
import { G0 } from "@/lib/sim/types";
import { pendulum } from "@/lib/sim/worlds/pendulum";

const rel = (a: number, b: number) => Math.abs(a - b) / b;

describe("Pendulum, normal physics", () => {
  it.each([0.2, 0.8, 1.5, 3])("period at 5° for L = %s m matches 2π√(L/g0) within 1%%", (length) => {
    const result = pendulum.simulate({ ...DEFAULT_SETUP, length, releaseAngle: 5 }, null);
    expect(result.valid).toBe(true);
    const expected = 2 * Math.PI * Math.sqrt(length / G0);
    expect(rel(result.outputs.period!, expected)).toBeLessThan(0.01);
  });

  it("release angle matters only slightly: about 7% longer at 60°", () => {
    const small = pendulum.simulate({ ...DEFAULT_SETUP, releaseAngle: 5 }, null).outputs.period!;
    const big = pendulum.simulate({ ...DEFAULT_SETUP, releaseAngle: 60 }, null).outputs.period!;
    const increase = big / small - 1;
    expect(increase).toBeGreaterThan(0.06);
    expect(increase).toBeLessThan(0.08);
  });

  it("mass and colour do nothing", () => {
    const base = pendulum.simulate(DEFAULT_SETUP, null).outputs.period!;
    expect(pendulum.simulate({ ...DEFAULT_SETUP, mass: 5 }, null).outputs.period).toBe(base);
    expect(pendulum.simulate({ ...DEFAULT_SETUP, colour: "blue" }, null).outputs.period).toBe(base);
  });

  it("swings symmetrically and returns a trajectory for animation", () => {
    const { trajectory } = pendulum.simulate({ ...DEFAULT_SETUP, releaseAngle: 30 }, null);
    const angles = trajectory.map((f) => f.x);
    const max = Math.max(...angles);
    const min = Math.min(...angles);
    expect(rel(max, (30 * Math.PI) / 180)).toBeLessThan(0.001);
    expect(rel(-min, max)).toBeLessThan(0.01);
  });

  it("adds measurement noise when given an rng", () => {
    const clean = pendulum.simulate(DEFAULT_SETUP, null).outputs.period!;
    const noisy = pendulum.simulate(DEFAULT_SETUP, null, createRng(3)).outputs.period!;
    expect(noisy).not.toBe(clean);
    expect(rel(noisy, clean)).toBeLessThan(0.05);
  });
});
