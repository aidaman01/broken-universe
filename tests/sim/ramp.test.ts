import { describe, expect, it } from "vitest";
import { R2, activeLaw } from "@/lib/laws/registry";
import { createRng } from "@/lib/rng";
import { DEFAULT_SETUP, DEG } from "@/lib/sim/controls";
import { G0 } from "@/lib/sim/types";
import { MU0, SLIDE_LENGTH, ramp } from "@/lib/sim/worlds/ramp";

const at = (rampAngle: number, extra = {}) => ({ ...DEFAULT_SETUP, rampAngle, ...extra });

describe("Ramp, normal physics", () => {
  it.each([15, 25, 35, 45, 60])("slide time at %i° matches √(2·2 m / a) within 1%", (angle) => {
    const a = G0 * (Math.sin(angle * DEG) - MU0 * Math.cos(angle * DEG));
    const expected = Math.sqrt((2 * SLIDE_LENGTH) / a);
    const result = ramp.simulate(at(angle), null);
    expect(result.valid).toBe(true);
    expect(Math.abs(result.outputs.slideTime! - expected) / expected).toBeLessThan(0.01);
  });

  it("does not slide when friction wins (tan θ ≤ μ)", () => {
    for (const angle of [5, 8, 11]) {
      const result = ramp.simulate(at(angle), null);
      expect(result.valid).toBe(false);
      expect(result.outputs.slideTime).toBeUndefined();
    }
    expect(ramp.simulate(at(12), null).valid).toBe(true);
  });

  it("mass, colour and size do nothing", () => {
    const base = ramp.simulate(at(30), null).outputs.slideTime!;
    for (const extra of [{ mass: 5 }, { colour: "green" }, { size: "large" }]) {
      expect(ramp.simulate(at(30, extra), null).outputs.slideTime).toBeCloseTo(base, 10);
    }
  });

  it("returns a trajectory that ends at 2 m", () => {
    const { trajectory } = ramp.simulate(at(30), null);
    expect(trajectory[0]!.x).toBe(0);
    expect(trajectory.at(-1)!.x).toBeCloseTo(SLIDE_LENGTH, 2);
  });

  it("adds measurement noise when given an rng", () => {
    const a = ramp.simulate(at(30), null, createRng(1)).outputs.slideTime!;
    const b = ramp.simulate(at(30), null, createRng(2)).outputs.slideTime!;
    expect(a).not.toBe(b);
    expect(Math.abs(a - b) / a).toBeLessThan(0.1);
  });

  it("speed-dependent friction (R2) still reaches the end of the ramp", () => {
    const active = activeLaw("R2", { k: 0.08 });
    expect(R2.id).toBe("R2");
    for (const angle of [6, 10, 30, 60]) expect(ramp.simulate(at(angle), active).valid).toBe(true);
  });
});
