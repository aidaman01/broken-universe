import { DEG } from "../controls";
import { frameSampler, integrateUntil } from "../integrate";
import { applyNoise } from "../noise";
import { G0, type ActiveLaw, type Setup, type SimResult, type World } from "../types";

/** Normal coefficient of friction between block and ramp. */
export const MU0 = 0.2;
/** The block slides this far from rest. */
export const SLIDE_LENGTH = 2;
const MAX_TIME = 120;

function frictionAt(active: ActiveLaw, setup: Setup, t: number, x: number, v: number): number {
  if (active?.law.friction) return active.law.friction({ t, x, v, setup, params: active.params });
  return MU0;
}

export const ramp: World = {
  id: "ramp",
  name: "Ramp",
  briefing: "Welcome to Planet Kepler-7. Something about sliding is probably different here. Find out what, or show that nothing is.",
  controls: ["mass", "rampAngle", "colour", "size"],
  outputs: ["slideTime"],
  primaryOutput: "slideTime",

  simulate(setup, active, rng): SimResult {
    const theta = setup.rampAngle * DEG;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    // a = g0 · (sin θ − μ · cos θ). Static check: if the block can't start moving, it does not slide.
    const startAccel = G0 * (sin - frictionAt(active, setup, 0, 0, 0) * cos);
    if (startAccel <= 0) return { valid: false, outputs: {}, trajectory: [{ t: 0, x: 0 }] };

    const sampler = frameSampler(60);
    const result = integrateUntil({
      // x = distance travelled down the slope (m), v = speed along it.
      start: { t: 0, x: 0, v: 0 },
      accel: (s) => {
        const a = G0 * (sin - frictionAt(active, setup, s.t, s.x, Math.max(s.v, 0)) * cos);
        // Kinetic friction can slow the block but never push it back up the slope.
        return s.v <= 0 ? Math.max(a, 0) : a;
      },
      event: (s) => SLIDE_LENGTH - s.x,
      maxTime: MAX_TIME,
      onStep: sampler.push,
    });
    sampler.finish(result.at);
    if (!result.hit) return { valid: false, outputs: {}, trajectory: sampler.frames };
    return { valid: true, outputs: applyNoise({ slideTime: result.at.t }, rng), trajectory: sampler.frames };
  },
};
